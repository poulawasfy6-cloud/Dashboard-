import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BLUEPRINT_LIMITS,
  INITIAL_ADMIN_EMAIL,
  isLicenseCurrentlyValid,
  isValidEmailAddress,
  isValidIdString,
  isValidMonthKey,
  validateClientLicenseInput,
  validateSystemOwnershipInput,
} from './src/utils/firebasePayloadGuard';

const rulesContent = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules includes default-deny global safety net and disables list queries everywhere', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  const listAllows = rulesContent.match(/allow list:\s*if\s*([^;]+);/g) || [];
  assert.ok(listAllows.length >= 4);
  for (const rule of listAllows) {
    assert.equal(rule.trim(), 'allow list: if false;');
  }
});

test('Dirty Dozen 1 & 2: Unverified admin spoof and non-admin hijacking are blocked by rules and validators', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /request\.auth\.token\.email == 'poulawasfy6@gmail\.com'/);
  assert.equal(isValidEmailAddress(INITIAL_ADMIN_EMAIL), true);

  const badOwnership = validateSystemOwnershipInput({
    adminEmail: 'not-an-email',
    adminName: 'Attacker',
    updatedBy: 'uid-1',
  });
  assert.equal(badOwnership.ok, false);
});

test('Dirty Dozen 3, 4, 5, 6, 7: Client license enforcement blocks suspended, expired, unassigned, and wrong-email users', () => {
  assert.match(rulesContent, /status != 'suspended'/);
  assert.match(rulesContent, /expiresAt > request\.time/);

  const now = Date.UTC(2026, 10, 30, 12, 0, 0);
  assert.deepEqual(
    isLicenseCurrentlyValid(
      { clientEmail: '', status: 'active', hasExpiry: false, expiresAtMs: now + 100000 },
      'brother@gmail.com',
      now,
    ),
    { authorized: false, reason: 'unassigned' },
  );

  assert.deepEqual(
    isLicenseCurrentlyValid(
      { clientEmail: 'brother@gmail.com', status: 'active', hasExpiry: false, expiresAtMs: now + 100000 },
      'stranger@gmail.com',
      now,
    ),
    { authorized: false, reason: 'email_mismatch' },
  );

  assert.deepEqual(
    isLicenseCurrentlyValid(
      { clientEmail: 'brother@gmail.com', status: 'suspended', hasExpiry: false, expiresAtMs: now + 100000 },
      'brother@gmail.com',
      now,
    ),
    { authorized: false, reason: 'suspended' },
  );

  assert.deepEqual(
    isLicenseCurrentlyValid(
      { clientEmail: 'brother@gmail.com', status: 'active', hasExpiry: true, expiresAtMs: now - 1000 },
      'brother@gmail.com',
      now,
    ),
    { authorized: false, reason: 'expired' },
  );

  assert.deepEqual(
    isLicenseCurrentlyValid(
      { clientEmail: 'brother@gmail.com', status: 'sold', hasExpiry: false, expiresAtMs: now - 1000 },
      'brother@gmail.com',
      now,
    ),
    { authorized: true, reason: 'ok' },
  );
});

test('Dirty Dozen 8, 9, 10: Shadow fields, ownerId/createdAt tampering, and updatedBy spoofing are blocked', () => {
  assert.match(rulesContent, /data\.keys\(\)\.hasAll\(/);
  assert.match(rulesContent, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesContent, /data\.updatedBy == request\.auth\.uid/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
});

test('Dirty Dozen 11 & 12: Path variable poisoning, monthKey mismatch, and array size exhaustion are blocked', () => {
  assert.equal(isValidIdString('primary'), true);
  assert.equal(isValidIdString('../../etc/passwd'), false);
  assert.equal(isValidIdString('a'.repeat(129)), false);

  assert.equal(isValidMonthKey('2026-11'), true);
  assert.equal(isValidMonthKey('2026-13'), false);
  assert.equal(isValidMonthKey('../2026'), false);

  assert.match(rulesContent, /data\.employees\.size\(\) <= 100/);
  assert.match(rulesContent, /data\.monthKeys\.size\(\) <= 120/);
  assert.match(rulesContent, /data\.sales\.size\(\) <= 500/);
  assert.match(rulesContent, /data\.transactions\.size\(\) <= 500/);
  assert.match(rulesContent, /data\.workLogs\.size\(\) <= 500/);
  assert.match(rulesContent, /incoming\(\)\.monthKey == monthKey/);

  const badLicense = validateClientLicenseInput({
    clientEmail: 'brother@gmail.com',
    clientUsername: '',
    status: 'active',
    planType: 'lifetime',
    hasExpiry: false,
    expiresAtMs: Date.now(),
    note: 'ok',
    updatedBy: 'bad uid with spaces',
  });
  assert.equal(badLicense.ok, false);
  assert.equal(BLUEPRINT_LIMITS.MONTH_RECORDS_MAX, 500);
});
