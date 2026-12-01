import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BUSINESS_CONFIG,
  INITIAL_EMPLOYEES,
  INITIAL_SALES,
  INITIAL_TRANSACTIONS,
  INITIAL_WORK_LOGS,
  buildBusinessAdvisorSnapshot,
  buildMonthlyComparison,
  buildTrendSeries,
  calculateSaleProfit,
  computePeriodComparison,
  filterByDateRange,
  filterSales,
  filterTransactions,
  formatArabicMonthLabel,
  formatMoney,
  formatSignedAmount,
  getInitialDateFilter,
  getPreviousMonthKey,
  listAvailableMonths,
  resolveDateRange,
  summarizeCashflow,
  summarizeEmployeePayroll,
  summarizeSales,
} from './goldBusinessLogic';

test('calculateSaleProfit computes exact revenue minus gold and labor costs', () => {
  assert.equal(
    calculateSaleProfit({ saleRevenue: 10000, goldCost: 7500, laborAndOverheadCost: 500 }),
    2000,
  );
});

test('summarizeSales tracks >95% bracelet dominance and Egyptian vs Italian gold totals', () => {
  const summary = summarizeSales(INITIAL_SALES);
  assert.ok(summary.braceletSharePercent >= 95);
  assert.ok(summary.totalRevenue > 0);
  assert.ok(summary.egyptian.revenue > 0);
  assert.ok(summary.italian.revenue > 0);
  assert.equal(
    Math.round(summary.egyptian.sharePercent + summary.italian.sharePercent),
    100,
  );
});

test('summarizeCashflow computes total in, total out, and net cashflow', () => {
  const novRange = resolveDateRange({ preset: 'month' }, '2026-11-30');
  const novTx = filterByDateRange(INITIAL_TRANSACTIONS, novRange.startDate, novRange.endDate);
  const cashflow = summarizeCashflow(novTx);
  assert.equal(cashflow.totalIn, 218600);
  assert.equal(cashflow.totalOut, 105750);
  assert.equal(cashflow.netCashflow, 112850);
});

test('summarizeEmployeePayroll computes earned, paid, and amount owed per employee', () => {
  const payroll = summarizeEmployeePayroll(INITIAL_EMPLOYEES, INITIAL_WORK_LOGS);
  const hassan = payroll.find((p) => p.employee.id === 'emp-1');
  assert.ok(hassan);
  assert.equal(hassan.amountOwed, 3600);
  assert.equal(hassan.unpaidLogsCount, 1);
});

test('filterSales and filterTransactions filter accurately in Arabic', () => {
  const novSales = filterByDateRange(INITIAL_SALES, '2026-11-01', '2026-11-30');
  const egyptianOnly = filterSales(novSales, '', 'ذهب مصري', 'all');
  assert.equal(egyptianOnly.length, 3);

  const outOnly = filterTransactions(INITIAL_TRANSACTIONS, 'سبيكة', 'out');
  assert.equal(outOnly.length, 1);
  assert.equal(outOnly[0].id, 'tx-3');
});

test('formatMoney, formatSignedAmount, and buildBusinessAdvisorSnapshot format cleanly in Arabic', () => {
  assert.equal(formatMoney(82800, 'EGP'), '82,800 ج.م');
  assert.equal(formatMoney(-1200, 'USD'), '-$1,200');
  assert.deepEqual(formatSignedAmount(82800, 'in', 'EGP'), {
    numberPart: '+82,800',
    suffixPart: 'ج.م',
  });
  assert.deepEqual(formatSignedAmount(68200, 'out', 'EGP'), {
    numberPart: '-68,200',
    suffixPart: 'ج.م',
  });
  assert.deepEqual(formatSignedAmount(500, 'out', 'USD'), {
    numberPart: '-$500',
    suffixPart: '',
  });
  const snapshot = buildBusinessAdvisorSnapshot(
    DEFAULT_BUSINESS_CONFIG,
    summarizeSales(INITIAL_SALES),
    summarizeCashflow(INITIAL_TRANSACTIONS),
    summarizeEmployeePayroll(INITIAL_EMPLOYEES, INITIAL_WORK_LOGS),
  );
  assert.ok(snapshot.includes('الذهب المصري:'));
  assert.ok(snapshot.includes('الذهب الإيطالي:'));
  assert.ok(snapshot.includes('حسن منصور'));
});

test('resolveDateRange handles today, week, month, prevMonth, and January year rollover', () => {
  const todayRange = resolveDateRange({ preset: 'today' }, '2026-11-30');
  assert.equal(todayRange.startDate, '2026-11-30');
  assert.equal(todayRange.previousStartDate, '2026-11-29');

  const weekRange = resolveDateRange({ preset: 'week' }, '2026-11-30');
  assert.equal(weekRange.startDate, '2026-11-24');
  assert.equal(weekRange.endDate, '2026-11-30');
  assert.equal(weekRange.previousStartDate, '2026-11-17');
  assert.equal(weekRange.previousEndDate, '2026-11-23');

  assert.equal(getPreviousMonthKey('2026-01'), '2025-12');
  assert.equal(formatArabicMonthLabel('2026-11'), 'نوفمبر 2026');

  const janRange = resolveDateRange({ preset: 'month' }, '2026-01-15');
  assert.equal(janRange.startDate, '2026-01-01');
  assert.equal(janRange.endDate, '2026-01-31');
  assert.equal(janRange.previousStartDate, '2025-12-01');
  assert.equal(janRange.previousEndDate, '2025-12-31');
});

test('computePeriodComparison compares November 2026 against October 2026 accurately', () => {
  const comparison = computePeriodComparison(
    INITIAL_SALES,
    INITIAL_TRANSACTIONS,
    { preset: 'month' },
    '2026-11-30',
  );
  assert.equal(comparison.revenue.current, 394400);
  assert.equal(comparison.revenue.previous, 311500);
  assert.equal(comparison.revenue.diff, 82900);
  assert.ok(comparison.revenue.percentChange !== null && comparison.revenue.percentChange > 20);
  assert.equal(comparison.profit.current, 59400);
  assert.equal(comparison.profit.previous, 44500);
});

test('buildMonthlyComparison and buildTrendSeries aggregate Sept, Oct, Nov 2026 accurately', () => {
  const months = listAvailableMonths(
    INITIAL_SALES,
    INITIAL_TRANSACTIONS,
    INITIAL_WORK_LOGS,
    '2026-11-30',
  );
  assert.deepEqual(months, ['2026-11', '2026-10', '2026-09']);

  const rows = buildMonthlyComparison(INITIAL_SALES, INITIAL_TRANSACTIONS, INITIAL_WORK_LOGS);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].monthKey, '2026-11');
  assert.equal(rows[0].profitDiffFromPrev, 59400 - 44500);
  assert.equal(rows[2].monthKey, '2026-09');
  assert.equal(rows[2].profitDiffFromPrev, null);

  const monthlyTrend = buildTrendSeries(INITIAL_SALES, INITIAL_TRANSACTIONS, 'monthly');
  assert.equal(monthlyTrend.length, 3);
  assert.equal(monthlyTrend[0].key, '2026-09');
  assert.equal(monthlyTrend[2].key, '2026-11');

  assert.deepEqual(getInitialDateFilter(INITIAL_SALES, INITIAL_TRANSACTIONS, '2026-11-30'), {
    preset: 'month',
  });
  assert.deepEqual(getInitialDateFilter(INITIAL_SALES, INITIAL_TRANSACTIONS, '2026-12-01'), {
    preset: 'customMonth',
    selectedMonth: '2026-11',
  });
});
