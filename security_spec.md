# Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants

1. **Super Admin Governance (`/system/ownership`)**:
   - Only a verified user (`email_verified == true`) matching the bootstrap admin (`poulawasfy6@gmail.com` before `/system/ownership` exists) or the currently recorded `adminEmail` may read, create, or update `/system/ownership`.
   - `adminEmail` must be lowercase, valid email syntax, and `updatedBy` must equal `request.auth.uid`.
   - `createdAt` is immutable and equals `request.time` on creation; `updatedAt` equals `request.time` on every write.
   - `allow list` and `allow delete` are permanently `false`.

2. **Single-Client License Isolation (`/system/clientLicense`)**:
   - Only `isSuperAdmin()` may create or update `/system/clientLicense`.
   - Only `isSuperAdmin()` or the exact verified user whose email equals `resource.data.clientEmail` may `get` `/system/clientLicense`. Unassigned or other users receive `PERMISSION_DENIED` (preventing PII leakage of the client's email).
   - `status` must be one of `['active', 'suspended', 'sold']`, `planType` must be one of `['trial', 'monthly', 'lifetime']`, and `expiresAt` must be a server/valid `timestamp`.
   - `allow list` and `allow delete` are permanently `false`.

3. **Workspace & Monthly Ledger Master Gate (`/workspaces/{workspaceId}` & `/workspaces/{workspaceId}/months/{monthKey}`)**:
   - Reads (`get`) and writes (`create`, `update`, `delete`) require `isSuperAdmin()` OR an active non-expired `isLicensedClient()` verified via `get(/system/clientLicense)`.
   - When `clientLicense.status == 'suspended'` or (`clientLicense.hasExpiry == true && clientLicense.expiresAt <= request.time`), client access is synchronously revoked across both workspace root and all monthly shards.
   - `workspaceId` must match `^[a-zA-Z0-9_\\-]+$` (`<= 128` chars) and `monthKey` must match `^[0-9]{4}-(0[1-9]|1[0-2])$` and match `incoming().monthKey`.
   - `ownerId` and `createdAt` are immutable after creation; `updatedBy` must strictly equal `request.auth.uid`.
   - Arrays (`employees <= 100`, `monthKeys <= 120`, `sales <= 500`, `transactions <= 500`, `workLogs <= 500`) are strictly bounded and type-guarded.
   - `allow list` is permanently `false` on all collections to prevent query scraping and O(n) rule evaluations.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Unverified Admin Email Spoof**: Caller has `email: "poulawasfy6@gmail.com"` with `email_verified: false` attempting `get` or `create` on `/system/ownership`.
2. **Self-Promotion / Hijack Ownership**: Non-admin user attempting `create` or `update` on `/system/ownership` setting `adminEmail` to their own email.
3. **Self-License Grant**: Unauthorized signed-in user attempting `create` or `update` on `/system/clientLicense` setting `clientEmail` to themselves and `status: "active"`.
4. **Client Self-Unsuspend**: Licensed client whose `status` was set to `"suspended"` attempting `update` on `/system/clientLicense` to flip `status` back to `"active"`.
5. **PII Leak Read on Client License**: Random signed-in user (not Admin, not `clientEmail`) attempting `get` or `list` on `/system/clientLicense` to discover who owns the shop license.
6. **Suspended Client Workspace Access**: Licensed client with `status: "suspended"` attempting `get` or `update` on `/workspaces/primary` or `/workspaces/primary/months/2026-11`.
7. **Expired License Client Access**: Licensed client with `hasExpiry: true` and `expiresAt <= request.time` attempting `get` or `update` on `/workspaces/primary`.
8. **Shadow Ghost Field Injection**: Authorized client sending a valid `WorkspaceRoot` update plus an extra shadow field `isAdminBypass: true` (blocked by `hasOnly` + `affectedKeys().hasOnly()`).
9. **Owner / CreatedAt Tampering**: Authorized client attempting to overwrite immutable `ownerId` or `createdAt` during an `update` on `/workspaces/primary`.
10. **UpdatedBy Identity Spoofing**: Authorized user attempting to write `updatedBy: "someone-else-uid"` instead of `request.auth.uid`.
11. **Path Variable / MonthKey Mismatch & Poisoning**: Writing to `/workspaces/primary/months/../../etc` or writing `monthKey: "2026-10"` inside `/workspaces/primary/months/2026-11`, or a 1.5KB `workspaceId`.
12. **Array Exhaustion ("Denial of Wallet")**: Authorized user attempting to push `monthKeys.size() > 120`, `employees.size() > 100`, or `sales.size() > 500`, or storing `JSON.stringify` shadow strings instead of typed arrays.
