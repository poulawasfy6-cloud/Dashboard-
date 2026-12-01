import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_EMPLOYEES, INITIAL_SALES, INITIAL_TRANSACTIONS, INITIAL_WORK_LOGS } from './goldBusinessLogic';
import {
  buildWorkspaceRootPayload,
  groupLedgerByMonth,
  mergeMonthlyLedgers,
  sanitizeBusinessConfig,
} from './firebasePayloadGuard';

test('groupLedgerByMonth and mergeMonthlyLedgers preserve all records cleanly across monthly shards', () => {
  const grouped = groupLedgerByMonth({
    sales: INITIAL_SALES,
    transactions: INITIAL_TRANSACTIONS,
    workLogs: INITIAL_WORK_LOGS,
  });

  assert.deepEqual(grouped.monthKeys, ['2026-11', '2026-10', '2026-09']);
  const merged = mergeMonthlyLedgers(Object.values(grouped.byMonth));
  assert.equal(merged.sales.length, INITIAL_SALES.length);
  assert.equal(merged.transactions.length, INITIAL_TRANSACTIONS.length);
  assert.equal(merged.workLogs.length, INITIAL_WORK_LOGS.length);
});

test('sanitizeBusinessConfig and buildWorkspaceRootPayload enforce blueprint bounds', () => {
  const longName = 'أ'.repeat(150);
  const cfg = sanitizeBusinessConfig({
    businessName: longName,
    ownerNote: 'ب'.repeat(300),
    currency: 'EGP',
    egyptianDefaultKarat: '21K',
    italianDefaultKarat: '18K',
  });
  assert.equal(cfg.businessName.length, 80);
  assert.equal(cfg.ownerNote.length, 180);

  const root = buildWorkspaceRootPayload({
    ownerId: 'uid_123',
    config: cfg,
    employees: INITIAL_EMPLOYEES,
    monthKeys: ['2026-11', 'invalid-month', '2026-10'],
    updatedBy: 'uid_123',
  });
  assert.deepEqual(root.monthKeys, ['2026-11', '2026-10']);
  assert.equal(root.employees.length, INITIAL_EMPLOYEES.length);
});
