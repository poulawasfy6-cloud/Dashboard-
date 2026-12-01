import { useState } from 'react';
import { BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import {
  buildTrendSeries,
  formatMoney,
  formatSignedAmount,
  type BusinessConfig,
  type MetricDelta,
  type MonthlyComparisonRow,
  type PeriodComparison,
  type ResolvedDateRange,
  type SaleEntry,
  type TransactionEntry,
  type TrendGranularity,
} from '../utils/goldBusinessLogic';

interface MonthlyComparisonSectionProps {
  config: BusinessConfig;
  sales: readonly SaleEntry[];
  transactions: readonly TransactionEntry[];
  resolvedRange: ResolvedDateRange;
  periodComparison: PeriodComparison;
  monthlyRows: readonly MonthlyComparisonRow[];
  onSelectMonth: (monthKey: string) => void;
}

function DeltaBadge({
  delta,
  currency,
  invertColors = false,
}: {
  delta: MetricDelta;
  currency: BusinessConfig['currency'];
  invertColors?: boolean;
}) {
  const signedDiff = formatSignedAmount(
    Math.abs(delta.diff),
    delta.diff >= 0 ? 'in' : 'out',
    currency,
  );

  if (delta.percentChange === null) {
    if (delta.diff === 0) {
      return <span className="text-xs text-slate-400">بدون بيانات سابقة</span>;
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 tabular-nums">
        <span dir="ltr" className="inline-block">
          {signedDiff.numberPart}
        </span>
        {signedDiff.suffixPart ? <span>{signedDiff.suffixPart}</span> : null}
        <span>عن الفترة السابقة</span>
      </span>
    );
  }

  const isPositive = delta.diff >= 0;
  const good = invertColors ? !isPositive : isPositive;
  const Icon = isPositive ? TrendingUp : TrendingDown;

  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
        good ? 'text-emerald-700' : 'text-red-700'
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span dir="ltr" className="inline-block">
        {isPositive ? '+' : ''}
        {delta.percentChange.toFixed(1)}%
      </span>
      <span className="font-normal text-slate-500">
        (<span dir="ltr" className="inline-block">{signedDiff.numberPart}</span>
        {signedDiff.suffixPart ? ` ${signedDiff.suffixPart}` : ''})
      </span>
    </span>
  );
}

export function MonthlyComparisonSection({
  config,
  sales,
  transactions,
  resolvedRange,
  periodComparison,
  monthlyRows,
  onSelectMonth,
}: MonthlyComparisonSectionProps) {
  const [granularity, setGranularity] = useState<TrendGranularity>('monthly');

  // For 'monthly' trend, always show all months chronologically so month-over-month trajectory is visible.
  // For 'daily' and 'weekly', respect the active date filter if set (or show full history when 'all').
  const trendBuckets = buildTrendSeries(
    sales,
    transactions,
    granularity,
    granularity === 'monthly' ? null : resolvedRange.startDate,
    granularity === 'monthly' ? null : resolvedRange.endDate,
  );

  const maxValue = Math.max(
    1,
    ...trendBuckets.map((b) => Math.max(b.revenue, b.profit, b.cashIn, b.cashOut)),
  );

  return (
    <div className="space-y-6">
      {/* Period-over-Period Delta Strip */}
      {periodComparison.previousLabel && (
        <section
          aria-labelledby="period-comparison-heading"
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="period-comparison-heading" className="text-lg font-semibold text-slate-900">
                مقارنة الفترة الحالية بالفترة السابقة
              </h2>
              <p className="text-xs text-slate-500">
                {periodComparison.currentLabel} مقارنةً بـ {periodComparison.previousLabel}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <p className="text-xs text-slate-500">تغير المبيعات</p>
              <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {formatMoney(periodComparison.revenue.current, config.currency)}
              </p>
              <DeltaBadge delta={periodComparison.revenue} currency={config.currency} />
              <p className="text-[11px] text-slate-500 tabular-nums">
                السابق: {formatMoney(periodComparison.revenue.previous, config.currency)}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <p className="text-xs text-slate-500">تغير صافي الربح</p>
              <p className="font-mono text-lg font-semibold text-emerald-700 tabular-nums">
                {formatMoney(periodComparison.profit.current, config.currency)}
              </p>
              <DeltaBadge delta={periodComparison.profit} currency={config.currency} />
              <p className="text-[11px] text-slate-500 tabular-nums">
                السابق: {formatMoney(periodComparison.profit.previous, config.currency)}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <p className="text-xs text-slate-500">تغير الوارد للخزينة</p>
              <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {formatMoney(periodComparison.cashIn.current, config.currency)}
              </p>
              <DeltaBadge delta={periodComparison.cashIn} currency={config.currency} />
              <p className="text-[11px] text-slate-500 tabular-nums">
                السابق: {formatMoney(periodComparison.cashIn.previous, config.currency)}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <p className="text-xs text-slate-500">تغير الصادر من الخزينة</p>
              <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {formatMoney(periodComparison.cashOut.current, config.currency)}
              </p>
              <DeltaBadge
                delta={periodComparison.cashOut}
                currency={config.currency}
                invertColors
              />
              <p className="text-[11px] text-slate-500 tabular-nums">
                السابق: {formatMoney(periodComparison.cashOut.previous, config.currency)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Daily / Weekly / Monthly Trend Chart */}
      <section
        aria-labelledby="trend-chart-heading"
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <BarChart3 className="mt-0.5 h-5 w-5 text-amber-700 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="trend-chart-heading" className="text-lg font-semibold text-slate-900">
                تطور المبيعات والأرباح (يومي / أسبوعي / شهري)
              </h2>
              <p className="text-xs text-slate-500">
                متابعة تصاعد أو تراجع المبيعات وصافي الربح عبر الأيام والأسابيع والشهور.
              </p>
            </div>
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto"
            role="group"
            aria-label="تدرج الرسم البياني"
          >
            {(
              [
                { id: 'daily', label: 'يومي' },
                { id: 'weekly', label: 'أسبوعي' },
                { id: 'monthly', label: 'شهري' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGranularity(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  granularity === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-600" aria-hidden="true" />
            <span>المبيعات (الإيرادات)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
            <span>صافي الربح</span>
          </span>
        </div>

        {trendBuckets.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">لا توجد سجلات مبيعات في هذه الفترة.</p>
        ) : (
          <div className="space-y-3">
            {trendBuckets.map((bucket) => {
              const revPct = Math.max(2, (bucket.revenue / maxValue) * 100);
              const profPct = Math.max(2, (Math.max(0, bucket.profit) / maxValue) * 100);
              return (
                <div key={bucket.key} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900">{bucket.label}</span>
                    <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                      <span className="text-slate-700">
                        مبيعات: {formatMoney(bucket.revenue, config.currency)}
                      </span>
                      <span className="font-semibold text-emerald-700">
                        ربح: {formatMoney(bucket.profit, config.currency)}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-600 transition-all duration-300"
                        style={{ width: `${bucket.revenue > 0 ? revPct : 0}%` }}
                      />
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                        style={{ width: `${bucket.profit > 0 ? profPct : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Month-by-Month Comparison Table */}
      <section
        aria-labelledby="monthly-table-heading"
        className="rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="monthly-table-heading" className="text-lg font-semibold text-slate-900">
              مقارنة الأشهر (كل شهر بالشهر اللي قبله)
            </h2>
            <p className="text-xs text-slate-500">
              ملخص شهري كامل للمبيعات، الأرباح، الذهب المصري والإيطالي، الخزينة، وشغل الموظفين. اضغط على أي شهر لعرض تفاصيله.
            </p>
          </div>
        </div>

        {monthlyRows.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">لا توجد أشهر مسجلة بعد.</p>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">الشهر</th>
                    <th className="py-3 px-3">المبيعات</th>
                    <th className="py-3 px-3">صافي الربح</th>
                    <th className="py-3 px-3">التغير عن الشهر السابق</th>
                    <th className="py-3 px-3">مصري / إيطالي</th>
                    <th className="py-3 px-3">صافي الخزينة</th>
                    <th className="py-3 px-4">شغل الموظفين</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {monthlyRows.map((row) => (
                    <tr
                      key={row.monthKey}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectMonth(row.monthKey)}
                          className="text-right font-semibold text-blue-700 hover:text-blue-800 hover:underline"
                        >
                          {row.monthLabel}
                        </button>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {row.units} قطعة · {row.grams.toFixed(1)} جم
                        </p>
                      </td>
                      <td className="py-3 px-3 font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatMoney(row.revenue, config.currency)}
                        {row.revenuePercentFromPrev !== null && (
                          <span
                            dir="ltr"
                            className={`block text-[11px] ${
                              row.revenuePercentFromPrev >= 0 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {row.revenuePercentFromPrev >= 0 ? '+' : ''}
                            {row.revenuePercentFromPrev.toFixed(1)}%
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatMoney(row.profit, config.currency)}
                        <span className="block text-[11px] font-normal text-slate-500">
                          هامش {row.marginPercent.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums whitespace-nowrap">
                        {row.profitDiffFromPrev === null ? (
                          <span className="text-slate-400">أول شهر مسجل</span>
                        ) : (
                          (() => {
                            const signed = formatSignedAmount(
                              Math.abs(row.profitDiffFromPrev),
                              row.profitDiffFromPrev >= 0 ? 'in' : 'out',
                              config.currency,
                            );
                            return (
                              <div className="space-y-0.5">
                                <span
                                  className={`font-semibold ${
                                    row.profitDiffFromPrev >= 0 ? 'text-emerald-700' : 'text-red-700'
                                  }`}
                                >
                                  <span dir="ltr" className="inline-block">
                                    {signed.numberPart}
                                  </span>
                                  {signed.suffixPart ? ` ${signed.suffixPart}` : ''}
                                </span>
                                {row.profitPercentFromPrev !== null && (
                                  <span
                                    dir="ltr"
                                    className={`block text-[11px] ${
                                      row.profitPercentFromPrev >= 0 ? 'text-emerald-700' : 'text-red-700'
                                    }`}
                                  >
                                    {row.profitPercentFromPrev >= 0 ? '+' : ''}
                                    {row.profitPercentFromPrev.toFixed(1)}%
                                  </span>
                                )}
                              </div>
                            );
                          })()
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        <span className="block">
                          مصري: {formatMoney(row.egyptianRevenue, config.currency)}
                        </span>
                        <span className="block">
                          إيطالي: {formatMoney(row.italianRevenue, config.currency)}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-3 font-mono font-medium tabular-nums whitespace-nowrap ${
                          row.netCashflow >= 0 ? 'text-slate-900' : 'text-red-700'
                        }`}
                      >
                        {formatMoney(row.netCashflow, config.currency)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {formatMoney(row.payrollEarned, config.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden divide-y divide-slate-200">
              {monthlyRows.map((row) => (
                <li key={row.monthKey} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectMonth(row.monthKey)}
                      className="text-sm font-semibold text-blue-700 hover:underline"
                    >
                      {row.monthLabel}
                    </button>
                    {row.profitPercentFromPrev !== null && (
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          row.profitPercentFromPrev >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        <span dir="ltr" className="inline-block">
                          {row.profitPercentFromPrev >= 0 ? '+' : ''}
                          {row.profitPercentFromPrev.toFixed(1)}%
                        </span>{' '}
                        <span>عن السابق</span>
                      </span>
                    )}
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-slate-500">المبيعات</dt>
                      <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatMoney(row.revenue, config.currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">صافي الربح</dt>
                      <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatMoney(row.profit, config.currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">صافي الخزينة</dt>
                      <dd className="font-mono font-medium text-slate-900 tabular-nums">
                        {formatMoney(row.netCashflow, config.currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">شغل الموظفين</dt>
                      <dd className="font-mono font-medium text-slate-700 tabular-nums">
                        {formatMoney(row.payrollEarned, config.currency)}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
