import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
  isPermissionDeniedError,
} from '../firebase';
import type {
  BusinessConfig,
  EmployeeProfile,
  EmployeeWorkLog,
  SaleEntry,
  TransactionEntry,
} from './goldBusinessLogic';
import {
  INITIAL_ADMIN_EMAIL,
  PRIMARY_WORKSPACE_ID,
  buildWorkspaceRootPayload,
  groupLedgerByMonth,
  isLicenseCurrentlyValid,
  mergeMonthlyLedgers,
  normalizeEmail,
  sanitizeBusinessConfig,
  sanitizeEmployees,
  validateClientLicenseInput,
  validateSystemOwnershipInput,
  type ClientLicenseRecord,
  type LicenseStatus,
  type PlanType,
  type SystemOwnershipRecord,
} from './firebasePayloadGuard';

export interface CloudAccessState {
  role: 'admin' | 'client' | 'denied';
  reason: 'ok' | 'unassigned' | 'email_mismatch' | 'suspended' | 'expired' | 'unverified';
  ownership: SystemOwnershipRecord | null;
  license: ClientLicenseRecord | null;
}

export interface LoadedCloudWorkspace {
  ownerId: string;
  config: BusinessConfig;
  employees: EmployeeProfile[];
  monthKeys: string[];
  sales: SaleEntry[];
  transactions: TransactionEntry[];
  workLogs: EmployeeWorkLog[];
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = Number((val as { seconds: unknown }).seconds);
    if (Number.isFinite(secs)) return secs * 1000;
  }
  return Date.UTC(2099, 11, 31, 23, 59, 59);
}

function farFutureTimestamp(): Timestamp {
  return Timestamp.fromMillis(Date.UTC(2099, 11, 31, 23, 59, 59));
}

function parseLicenseDoc(raw: Record<string, unknown>): ClientLicenseRecord {
  return {
    clientEmail: typeof raw.clientEmail === 'string' ? raw.clientEmail : '',
    clientUsername: typeof raw.clientUsername === 'string' ? raw.clientUsername : 'حساب المتجر',
    status: (raw.status as LicenseStatus) || 'active',
    planType: (raw.planType as PlanType) || 'trial',
    hasExpiry: Boolean(raw.hasExpiry),
    expiresAtMs: timestampToMs(raw.expiresAt),
    note: typeof raw.note === 'string' ? raw.note : '',
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : '',
  };
}

export async function resolveUserAccessAndBootstrap(params: {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}): Promise<CloudAccessState> {
  if (!params.emailVerified || !params.email) {
    return { role: 'denied', reason: 'unverified', ownership: null, license: null };
  }

  const normalizedUserEmail = normalizeEmail(params.email);
  const ownershipRef = doc(db, 'system', 'ownership');
  const licenseRef = doc(db, 'system', 'clientLicense');

  let ownership: SystemOwnershipRecord | null = null;
  let isAdmin = false;

  try {
    const snap = await getDoc(ownershipRef);
    if (snap.exists()) {
      const data = snap.data() as SystemOwnershipRecord;
      ownership = {
        adminEmail: normalizeEmail(data.adminEmail || ''),
        adminName: data.adminName || 'مدير النظام',
        previousAdminEmail: data.previousAdminEmail || '',
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        updatedBy: data.updatedBy || '',
      };
      isAdmin = ownership.adminEmail === normalizedUserEmail;
    } else if (normalizedUserEmail === INITIAL_ADMIN_EMAIL) {
      // First-time bootstrap for initial Super Admin
      const initialAdminName = (params.displayName || 'مدير النظام').trim().slice(0, 80);
      const valid = validateSystemOwnershipInput({
        adminEmail: normalizedUserEmail,
        adminName: initialAdminName,
        previousAdminEmail: '',
        updatedBy: params.uid,
      });
      if (valid.ok) {
        try {
          await setDoc(ownershipRef, {
            ...valid.data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          ownership = valid.data;
          isAdmin = true;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'system/ownership');
        }
      }
    }
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.GET, 'system/ownership');
    }
  }

  let license: ClientLicenseRecord | null = null;
  try {
    const licSnap = await getDoc(licenseRef);
    if (licSnap.exists()) {
      license = parseLicenseDoc(licSnap.data());
    } else if (isAdmin) {
      const validLic = validateClientLicenseInput({
        clientEmail: '',
        clientUsername: 'حساب المتجر الرئيسي',
        status: 'active',
        planType: 'trial',
        hasExpiry: false,
        expiresAtMs: farFutureTimestamp().toMillis(),
        note: 'بانتظار تعيين البريد الإلكتروني للعميل',
        updatedBy: params.uid,
      });
      if (validLic.ok) {
        try {
          await setDoc(licenseRef, {
            clientEmail: validLic.data.clientEmail,
            clientUsername: validLic.data.clientUsername,
            status: validLic.data.status,
            planType: validLic.data.planType,
            hasExpiry: validLic.data.hasExpiry,
            expiresAt: farFutureTimestamp(),
            note: validLic.data.note,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            updatedBy: params.uid,
          });
          license = validLic.data;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'system/clientLicense');
        }
      }
    }
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.GET, 'system/clientLicense');
    }
  }

  if (isAdmin) {
    return { role: 'admin', reason: 'ok', ownership, license };
  }

  if (!license) {
    return { role: 'denied', reason: 'unassigned', ownership: null, license: null };
  }

  const check = isLicenseCurrentlyValid(license, normalizedUserEmail);
  if (!check.authorized) {
    return { role: 'denied', reason: check.reason, ownership: null, license };
  }

  return { role: 'client', reason: 'ok', ownership: null, license };
}

export function subscribeClientLicense(
  onUpdate: (license: ClientLicenseRecord | null) => void,
  onDenied: () => void,
): Unsubscribe {
  const licenseRef = doc(db, 'system', 'clientLicense');
  return onSnapshot(
    licenseRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(parseLicenseDoc(snap.data()));
    },
    (err) => {
      if (isPermissionDeniedError(err)) {
        onDenied();
        return;
      }
      handleFirestoreError(err, OperationType.GET, 'system/clientLicense');
    },
  );
}

export async function saveClientLicenseSettings(params: {
  uid: string;
  clientEmail: string;
  clientUsername: string;
  status: LicenseStatus;
  planType: PlanType;
  hasExpiry: boolean;
  expiresAtIsoDate: string;
  note: string;
}): Promise<{ ok: true; data: ClientLicenseRecord } | { ok: false; error: string }> {
  const expiresAtMs =
    params.hasExpiry && params.expiresAtIsoDate
      ? Date.parse(`${params.expiresAtIsoDate}T23:59:59.000Z`)
      : farFutureTimestamp().toMillis();

  const validation = validateClientLicenseInput({
    clientEmail: params.clientEmail,
    clientUsername: params.clientUsername,
    status: params.status,
    planType: params.planType,
    hasExpiry: params.hasExpiry,
    expiresAtMs,
    note: params.note,
    updatedBy: params.uid,
  });

  if (!validation.ok) {
    return validation;
  }

  const licenseRef = doc(db, 'system', 'clientLicense');
  const expiresTimestamp = Timestamp.fromMillis(validation.data.expiresAtMs);

  try {
    const existing = await getDoc(licenseRef);
    const basePayload = {
      clientEmail: validation.data.clientEmail,
      clientUsername: validation.data.clientUsername,
      status: validation.data.status,
      planType: validation.data.planType,
      hasExpiry: validation.data.hasExpiry,
      expiresAt: expiresTimestamp,
      note: validation.data.note,
      updatedAt: serverTimestamp(),
      updatedBy: params.uid,
    };
    if (existing.exists()) {
      await updateDoc(licenseRef, basePayload);
    } else {
      await setDoc(licenseRef, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return { ok: true, data: validation.data };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'system/clientLicense');
  }
}

export async function transferAdminOwnership(params: {
  uid: string;
  currentAdminEmail: string;
  newAdminEmail: string;
  newAdminName: string;
  clientUsername: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const validation = validateSystemOwnershipInput({
    adminEmail: params.newAdminEmail,
    adminName: params.newAdminName,
    previousAdminEmail: params.currentAdminEmail,
    updatedBy: params.uid,
  });
  if (!validation.ok) {
    return validation;
  }

  const ownershipRef = doc(db, 'system', 'ownership');
  const licenseRef = doc(db, 'system', 'clientLicense');

  try {
    const licSnap = await getDoc(licenseRef);
    const licUpdate = {
      clientEmail: validation.data.adminEmail,
      clientUsername: params.clientUsername.trim().slice(0, 60) || validation.data.adminName,
      status: 'sold' as const,
      planType: 'lifetime' as const,
      hasExpiry: false,
      expiresAt: farFutureTimestamp(),
      note: 'تم بيع اللوحة ونقل الملكية الكاملة للمشتري.',
      updatedAt: serverTimestamp(),
      updatedBy: params.uid,
    };
    if (licSnap.exists()) {
      await updateDoc(licenseRef, licUpdate);
    } else {
      await setDoc(licenseRef, {
        ...licUpdate,
        createdAt: serverTimestamp(),
      });
    }

    const ownSnap = await getDoc(ownershipRef);
    if (ownSnap.exists()) {
      await updateDoc(ownershipRef, {
        adminEmail: validation.data.adminEmail,
        adminName: validation.data.adminName,
        previousAdminEmail: validation.data.previousAdminEmail,
        updatedAt: serverTimestamp(),
        updatedBy: params.uid,
      });
    } else {
      await setDoc(ownershipRef, {
        ...validation.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return { ok: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'system/ownership');
  }
}

export async function loadOrInitializeCloudWorkspace(params: {
  uid: string;
  seedLedger: {
    config: BusinessConfig;
    employees: EmployeeProfile[];
    sales: SaleEntry[];
    transactions: TransactionEntry[];
    workLogs: EmployeeWorkLog[];
  };
}): Promise<LoadedCloudWorkspace> {
  const rootRef = doc(db, 'workspaces', PRIMARY_WORKSPACE_ID);
  let rootSnap;

  try {
    rootSnap = await getDoc(rootRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `workspaces/${PRIMARY_WORKSPACE_ID}`);
  }

  if (!rootSnap.exists()) {
    const grouped = groupLedgerByMonth({
      sales: params.seedLedger.sales,
      transactions: params.seedLedger.transactions,
      workLogs: params.seedLedger.workLogs,
    });
    const rootPayload = buildWorkspaceRootPayload({
      ownerId: params.uid,
      config: params.seedLedger.config,
      employees: params.seedLedger.employees,
      monthKeys: grouped.monthKeys,
      updatedBy: params.uid,
    });

    try {
      await setDoc(rootRef, {
        ...rootPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `workspaces/${PRIMARY_WORKSPACE_ID}`);
    }

    for (const mk of grouped.monthKeys) {
      const shardRef = doc(db, 'workspaces', PRIMARY_WORKSPACE_ID, 'months', mk);
      const bucket = grouped.byMonth[mk];
      try {
        await setDoc(shardRef, {
          monthKey: mk,
          ownerId: params.uid,
          sales: bucket.sales,
          transactions: bucket.transactions,
          workLogs: bucket.workLogs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          updatedBy: params.uid,
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `workspaces/${PRIMARY_WORKSPACE_ID}/months/${mk}`,
        );
      }
    }

    const merged = mergeMonthlyLedgers(Object.values(grouped.byMonth));
    return {
      ownerId: params.uid,
      config: sanitizeBusinessConfig(params.seedLedger.config),
      employees: rootPayload.employees,
      monthKeys: rootPayload.monthKeys,
      ...merged,
    };
  }

  const rootData = rootSnap.data() as Record<string, unknown>;
  const ownerId = typeof rootData.ownerId === 'string' ? rootData.ownerId : params.uid;
  const config = sanitizeBusinessConfig({
    businessName: String(rootData.businessName || ''),
    ownerNote: String(rootData.ownerNote || ''),
    currency: (rootData.currency as BusinessConfig['currency']) || 'EGP',
    egyptianDefaultKarat:
      (rootData.egyptianDefaultKarat as BusinessConfig['egyptianDefaultKarat']) || '21K',
    italianDefaultKarat:
      (rootData.italianDefaultKarat as BusinessConfig['italianDefaultKarat']) || '18K',
  });
  const employees = sanitizeEmployees(
    Array.isArray(rootData.employees) ? (rootData.employees as EmployeeProfile[]) : [],
  );
  const monthKeys = Array.isArray(rootData.monthKeys)
    ? (rootData.monthKeys as unknown[]).filter((m): m is string => typeof m === 'string')
    : [];

  const shardDocs: Array<{
    sales: SaleEntry[];
    transactions: TransactionEntry[];
    workLogs: EmployeeWorkLog[];
  }> = [];

  for (const mk of monthKeys) {
    const shardRef = doc(db, 'workspaces', PRIMARY_WORKSPACE_ID, 'months', mk);
    try {
      const shardSnap = await getDoc(shardRef);
      if (shardSnap.exists()) {
        const sd = shardSnap.data() as Record<string, unknown>;
        shardDocs.push({
          sales: Array.isArray(sd.sales) ? (sd.sales as SaleEntry[]) : [],
          transactions: Array.isArray(sd.transactions)
            ? (sd.transactions as TransactionEntry[])
            : [],
          workLogs: Array.isArray(sd.workLogs) ? (sd.workLogs as EmployeeWorkLog[]) : [],
        });
      }
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.GET,
        `workspaces/${PRIMARY_WORKSPACE_ID}/months/${mk}`,
      );
    }
  }

  const merged = mergeMonthlyLedgers(shardDocs);
  return {
    ownerId,
    config,
    employees,
    monthKeys,
    ...merged,
  };
}

export async function persistWorkspaceToCloud(params: {
  uid: string;
  ownerId: string;
  previousMonthKeys: readonly string[];
  config: BusinessConfig;
  employees: readonly EmployeeProfile[];
  sales: readonly SaleEntry[];
  transactions: readonly TransactionEntry[];
  workLogs: readonly EmployeeWorkLog[];
}): Promise<string[]> {
  const grouped = groupLedgerByMonth({
    sales: params.sales,
    transactions: params.transactions,
    workLogs: params.workLogs,
  });

  const rootRef = doc(db, 'workspaces', PRIMARY_WORKSPACE_ID);
  const rootPayload = buildWorkspaceRootPayload({
    ownerId: params.ownerId,
    config: params.config,
    employees: params.employees,
    monthKeys: grouped.monthKeys,
    updatedBy: params.uid,
  });

  try {
    await updateDoc(rootRef, {
      businessName: rootPayload.businessName,
      ownerNote: rootPayload.ownerNote,
      currency: rootPayload.currency,
      egyptianDefaultKarat: rootPayload.egyptianDefaultKarat,
      italianDefaultKarat: rootPayload.italianDefaultKarat,
      employees: rootPayload.employees,
      monthKeys: rootPayload.monthKeys,
      updatedAt: serverTimestamp(),
      updatedBy: params.uid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workspaces/${PRIMARY_WORKSPACE_ID}`);
  }

  for (const mk of grouped.monthKeys) {
    const shardRef = doc(db, 'workspaces', PRIMARY_WORKSPACE_ID, 'months', mk);
    const bucket = grouped.byMonth[mk];
    try {
      const existing = await getDoc(shardRef);
      if (existing.exists()) {
        await updateDoc(shardRef, {
          sales: bucket.sales,
          transactions: bucket.transactions,
          workLogs: bucket.workLogs,
          updatedAt: serverTimestamp(),
          updatedBy: params.uid,
        });
      } else {
        await setDoc(shardRef, {
          monthKey: mk,
          ownerId: params.ownerId,
          sales: bucket.sales,
          transactions: bucket.transactions,
          workLogs: bucket.workLogs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          updatedBy: params.uid,
        });
      }
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `workspaces/${PRIMARY_WORKSPACE_ID}/months/${mk}`,
      );
    }
  }

  const nextSet = new Set(grouped.monthKeys);
  for (const oldMk of params.previousMonthKeys) {
    if (!nextSet.has(oldMk)) {
      const oldRef = doc(db, 'workspaces', PRIMARY_WORKSPACE_ID, 'months', oldMk);
      try {
        await deleteDoc(oldRef);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `workspaces/${PRIMARY_WORKSPACE_ID}/months/${oldMk}`,
        );
      }
    }
  }

  return grouped.monthKeys;
}
