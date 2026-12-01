import { useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { authorizedFetch } from '../firebase';
import { MonthlyComparisonSection } from './MonthlyComparisonSection';
import { TimePeriodBar } from './TimePeriodBar';
import {
  buildBusinessAdvisorSnapshot,
  formatMoney,
  formatSignedAmount,
  type BusinessConfig,
  type CashflowSummary,
  type DashboardSection,
  type DateRangeFilter,
  type EmployeePaySummary,
  type MonthlyComparisonRow,
  type PeriodComparison,
  type ResolvedDateRange,
  type SaleEntry,
  type SalesSummary,
  type TransactionEntry,
} from '../utils/goldBusinessLogic';
import {
  MODEL_PROFILES,
  parseGeminiErrorResponse,
  validatePromptInput,
  type GeminiModelId,
} from '../utils/workspaceLogic';

interface GoldOverviewPanelProps {
  config: BusinessConfig;
  allSales: readonly SaleEntry[];
  allTransactions: readonly TransactionEntry[];
  sales: readonly SaleEntry[];
  salesSummary: SalesSummary;
  transactions: readonly TransactionEntry[];
  cashflow: CashflowSummary;
  payroll: readonly EmployeePaySummary[];
  dateFilter: DateRangeFilter;
  resolvedRange: ResolvedDateRange;
  availableMonths: readonly string[];
  periodComparison: PeriodComparison;
  monthlyRows: readonly MonthlyComparisonRow[];
  onChangeDateFilter: (next: DateRangeFilter) => void;
  onSelectMonth: (monthKey: string) => void;
  onNavigate: (section: DashboardSection) => void;
  onQuickLogSale: () => void;
  onQuickLogTransaction: () => void;
  onQuickLogWork: () => void;
}

export function GoldOverviewPanel({
  config,
  allSales,
  allTransactions,
  salesSummary,
  transactions,
  cashflow,
  payroll,
  dateFilter,
  resolvedRange,
  availableMonths,
  periodComparison,
  monthlyRows,
  onChangeDateFilter,
  onSelectMonth,
  onNavigate,
  onQuickLogSale,
  onQuickLogTransaction,
  onQuickLogWork,
}: GoldOverviewPanelProps) {
  const [selectedModel, setSelectedModel] = useState<GeminiModelId>('gemini-4-hydrogen');
  const [prompt, setPrompt] = useState<string>(
    'قارن هامش الربح بين أساور الذهب المصري والذهب الإيطالي، واقترح أين نركز المخزون والتصنيع هذا الأسبوع.',
  );
  const [advice, setAdvice] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const totalOwed = payroll.reduce((sum, p) => sum + p.amountOwed, 0);

  const handleAskAdvisor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validatePromptInput(prompt);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    const liveSnapshot = buildBusinessAdvisorSnapshot(
      config,
      salesSummary,
      cashflow,
      payroll,
    );

    setLoading(true);
    try {
      const res = await authorizedFetch('/api/gemini/intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel,
          prompt: `${validation.trimmed}\n\nأجب باللغة العربية بشكل منظم ومختصر.`,
          context: liveSnapshot,
          taskType: 'gold-business-advisor',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(parseGeminiErrorResponse(res.status, data));
        return;
      }
      setAdvice(data.text || '');
    } catch {
      setError('تعذر الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {config.businessName}
          </h1>
          <p className="mt-1 text-sm sm:text-base text-slate-600">
            {config.ownerNote} · متابعة فورية للمبيعات والأرباح والمعاملات اليومية ومستحقات الموظفين.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onQuickLogSale}
            className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-amber-800 transition-colors whitespace-nowrap"
          >
            + تسجيل بيع
          </button>
          <button
            type="button"
            onClick={onQuickLogTransaction}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            + حركة وارد / صادر
          </button>
          <button
            type="button"
            onClick={onQuickLogWork}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            + تسجيل عمل موظف
          </button>
        </div>
      </div>

      {/* Time Period Filter Bar (Today / Week / Month / Custom Month / Range) */}
      <TimePeriodBar
        filter={dateFilter}
        resolvedRange={resolvedRange}
        availableMonths={availableMonths}
        onChange={onChangeDateFilter}
      />

      {/* 4-column responsive KPI strip */}
      <section aria-label="المؤشرات الرئيسية للنشاط" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">إجمالي المبيعات (الإيرادات)</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatMoney(salesSummary.totalRevenue, config.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {salesSummary.totalUnits} قطعة · {salesSummary.totalGrams.toFixed(1)} جرام
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">صافي الربح</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatMoney(salesSummary.totalProfit, config.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            هامش {salesSummary.marginPercent.toFixed(1)}% · التكلفة {formatMoney(salesSummary.totalCost, config.currency)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">نسبة مبيعات الأساور</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {salesSummary.braceletSharePercent.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {salesSummary.braceletUnits} من أصل {salesSummary.totalUnits} قطعة مباعة
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">المستحق دفعه للموظفين</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {formatMoney(totalOwed, config.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            صافي الخزينة: {formatMoney(cashflow.netCashflow, config.currency)}
          </p>
        </div>
      </section>

      {/* Egyptian Gold vs Italian Gold Breakdown */}
      <section aria-labelledby="gold-mix-heading" className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="gold-mix-heading" className="text-lg font-semibold text-slate-900">
              مقارنة أداء الذهب المصري والذهب الإيطالي
            </h2>
            <p className="text-xs text-slate-500">
              توزيع الإيرادات والتكلفة وصافي الربح والأوزان المباعة لكل نوع ذهب.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
          >
            <span>تعديل سجل المبيعات</span>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 tabular-nums">
            <span>الذهب المصري ({salesSummary.egyptian.sharePercent.toFixed(1)}%)</span>
            <span>الذهب الإيطالي ({salesSummary.italian.sharePercent.toFixed(1)}%)</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 flex">
            <div
              style={{ width: `${salesSummary.egyptian.sharePercent}%` }}
              className="bg-amber-600 transition-all duration-300"
              aria-label={`الذهب المصري ${salesSummary.egyptian.sharePercent.toFixed(1)}%`}
            />
            <div
              style={{ width: `${salesSummary.italian.sharePercent}%` }}
              className="bg-blue-700 transition-all duration-300"
              aria-label={`الذهب الإيطالي ${salesSummary.italian.sharePercent.toFixed(1)}%`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                الذهب المصري ({config.egyptianDefaultKarat})
              </h3>
              <span className="font-mono text-xs font-medium text-amber-800 tabular-nums">
                {salesSummary.egyptian.units} قطعة · {salesSummary.egyptian.grams.toFixed(1)} جم
              </span>
            </div>
            <dl className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <dt className="text-slate-500">المبيعات</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {formatMoney(salesSummary.egyptian.revenue, config.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">التكلفة</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-700 tabular-nums">
                  {formatMoney(salesSummary.egyptian.cost, config.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">الربح</dt>
                <dd className="mt-0.5 font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatMoney(salesSummary.egyptian.profit, config.currency)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                الذهب الإيطالي ({config.italianDefaultKarat})
              </h3>
              <span className="font-mono text-xs font-medium text-blue-800 tabular-nums">
                {salesSummary.italian.units} قطعة · {salesSummary.italian.grams.toFixed(1)} جم
              </span>
            </div>
            <dl className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <dt className="text-slate-500">المبيعات</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {formatMoney(salesSummary.italian.revenue, config.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">التكلفة</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-700 tabular-nums">
                  {formatMoney(salesSummary.italian.cost, config.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">الربح</dt>
                <dd className="mt-0.5 font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatMoney(salesSummary.italian.profit, config.currency)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Daily Transactions In/Out + Employee Work & Pay Owed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="overview-cashflow-heading"
          className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="overview-cashflow-heading" className="text-lg font-semibold text-slate-900">
                المعاملات اليومية (الوارد والصادر)
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                الوارد: {formatMoney(cashflow.totalIn, config.currency)} · الصادر: {formatMoney(cashflow.totalOut, config.currency)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              عرض السجل الكامل
            </button>
          </div>

          {transactions.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">لا توجد معاملات مسجلة بعد.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {transactions.slice(0, 5).map((tx) => (
                <li key={tx.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {tx.description}
                    </p>
                    <p className="text-xs text-slate-500">
                      <span>{tx.date}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{tx.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{tx.paymentMethod}</span>
                    </p>
                  </div>
                  {(() => {
                    const signed = formatSignedAmount(tx.amount, tx.direction, config.currency);
                    return (
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                          tx.direction === 'in' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        <span dir="ltr" className="inline-block">
                          {signed.numberPart}
                        </span>
                        {signed.suffixPart ? (
                          <>
                            {' '}
                            <span>{signed.suffixPart}</span>
                          </>
                        ) : null}
                      </span>
                    );
                  })()}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="overview-payroll-heading"
          className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="overview-payroll-heading" className="text-lg font-semibold text-slate-900">
                أعمال الموظفين والمبالغ المستحقة
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                إجمالي المستحق المتبقي: {formatMoney(totalOwed, config.currency)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('employees')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              إدارة الموظفين
            </button>
          </div>

          {payroll.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">لا يوجد موظفون مضافون بعد.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2 pl-3">الموظف</th>
                    <th className="py-2 px-2 text-left">الشغل</th>
                    <th className="py-2 px-2 text-left">المدفوع</th>
                    <th className="py-2 pr-2 text-left">المستحق له</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {payroll.map((item) => (
                    <tr key={item.employee.id}>
                      <td className="py-2.5 pl-3">
                        <p className="font-semibold text-slate-900">{item.employee.name}</p>
                        <p className="text-xs text-slate-500">
                          {item.employee.role} · {item.employee.payModel}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 text-left font-mono text-xs text-slate-700 tabular-nums">
                        {item.totalUnits}
                      </td>
                      <td className="py-2.5 px-2 text-left font-mono text-xs text-slate-600 tabular-nums">
                        {formatMoney(item.totalPaid, config.currency)}
                      </td>
                      <td className="py-2.5 pr-2 text-left font-mono font-semibold text-amber-700 tabular-nums">
                        {formatMoney(item.amountOwed, config.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Period-over-Period Comparison, Daily/Weekly/Monthly Trend & Multi-Month Table */}
      <MonthlyComparisonSection
        config={config}
        sales={allSales}
        transactions={allTransactions}
        resolvedRange={resolvedRange}
        periodComparison={periodComparison}
        monthlyRows={monthlyRows}
        onSelectMonth={onSelectMonth}
      />

      {/* Live Gemini Business Advisor */}
      <section
        aria-labelledby="business-advisor-heading"
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="business-advisor-heading" className="text-lg font-semibold text-slate-900">
              المحلل الذكي للأعمال (Gemini)
            </h2>
            <p className="text-xs text-slate-500">
              اسأل عن أرباح الذهب المصري والإيطالي، التدفق النقدي، أو تكلفة عمالة الورشة بناءً على الأرقام الفعلية.
            </p>
          </div>
          <select
            aria-label="اختيار نموذج الذكاء الاصطناعي"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value as GeminiModelId)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none self-start sm:self-auto"
          >
            {MODEL_PROFILES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} ({m.latencyTier})
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleAskAdvisor} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            aria-label="سؤال لمحلل الأعمال"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="اسأل عن التسعير، هوامش الربح، توريد الذهب، أو مستحقات الموظفين..."
            className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{loading ? 'جاري التحليل...' : 'تحليل الأرقام'}</span>
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs sm:text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {advice && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
            {advice}
          </div>
        )}
      </section>
    </div>
  );
}
