import { useEffect, useState } from 'react';
import { Copy, Loader2 } from 'lucide-react';
import { authorizedFetch } from '../firebase';
import {
  buildBusinessAdvisorSnapshot,
  type BusinessConfig,
  type CashflowSummary,
  type EmployeePaySummary,
  type SalesSummary,
} from '../utils/goldBusinessLogic';
import { parseGeminiErrorResponse, validatePromptInput } from '../utils/workspaceLogic';

interface DeepThinkingPanelProps {
  config: BusinessConfig;
  salesSummary: SalesSummary;
  cashflow: CashflowSummary;
  payroll: readonly EmployeePaySummary[];
  prefillTitle?: string;
  prefillContext?: string;
}

const COMPLEX_STARTERS = [
  {
    label: 'تحسين هامش ربح المصري والإيطالي',
    query:
      'حلل أرقام المبيعات والتكلفة للذهب المصري عيار ٢١ والذهب الإيطالي عيار ١٨، وحدد خطة تسعير وتوزيع مخزون تزيد صافي الربح مع الحفاظ على سيولة الخزينة.',
  },
  {
    label: 'إدارة السيولة وتكلفة العمالة',
    query:
      'بناءً على حركة الوارد والصادر والمبالغ المستحقة للموظفين، اقترح جدول سداد مثالي للموردين والموظفين دون الإضرار بالسيولة اليومية لشراء الذهب الخام.',
  },
  {
    label: 'تقييم كفاءة الإنتاج بالقطعة مقابل اليومية',
    query:
      'قارن إنتاجية الموظفين وتكلفة المصنعية لكل نوع ذهب، واذكر التعديلات الموصى بها في نظام الأجور لتحقيق أعلى عائد لكل جرام مُصنّع.',
  },
];

export function DeepThinkingPanel({
  config,
  salesSummary,
  cashflow,
  payroll,
  prefillTitle,
  prefillContext,
}: DeepThinkingPanelProps) {
  const [attachLiveLedger, setAttachLiveLedger] = useState<boolean>(true);
  const [query, setQuery] = useState<string>(COMPLEX_STARTERS[0].query);
  const [adHocContext, setAdHocContext] = useState<string>(prefillContext || '');
  const [answer, setAnswer] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (prefillContext) {
      setAdHocContext(prefillContext);
      setQuery(
        `حلل المحتوى المرفق (${prefillTitle || 'ملاحظات الورشة'}) بعمق وربطه بأرقام المتجر الحالية، واذكر التوصيات العملية باللغة العربية.`,
      );
    }
  }, [prefillContext, prefillTitle]);

  const handleRunThinking = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCopied(false);

    const validation = validatePromptInput(query, 24000);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    const parts: string[] = [];
    if (attachLiveLedger) {
      parts.push(
        `=== بيانات المتجر الحالية ===\n${buildBusinessAdvisorSnapshot(
          config,
          salesSummary,
          cashflow,
          payroll,
        )}`,
      );
    }
    if (adHocContext.trim()) {
      parts.push(`=== مواد مرفقة من التفريغ أو الفيديو ===\n${adHocContext.trim()}`);
    }

    setLoading(true);
    try {
      const res = await authorizedFetch('/api/gemini/think', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: `${validation.trimmed}\n\nأجب باللغة العربية بشكل تفصيلي ومنظم.`,
          attachedContext: parts.join('\n\n'),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(parseGeminiErrorResponse(res.status, data));
        return;
      }
      setAnswer(data.answer || '');
    } catch {
      setError('حدث خطأ في الاتصال أثناء تشغيل التفكير العميق.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!answer) return;
    await navigator.clipboard.writeText(answer).catch(() => undefined);
    setCopied(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          المستشار الذكي العميق للأعمال
        </h1>
        <p className="mt-1 text-sm sm:text-base text-slate-600 max-w-2xl">
          تحليل مالي واستراتيجي عميق باستخدام نموذج Gemini 4 Carbon وتفعيل مستوى التفكير العالي ThinkingLevel.HIGH.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside
          aria-labelledby="context-attachments-heading"
          className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-5"
        >
          <div>
            <h2 id="context-attachments-heading" className="text-base font-semibold text-slate-900">
              البيانات المرفقة للتحليل
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              يمكنك إرفاق أرقام المتجر الحية مباشرة ليحللها النموذج بدقة.
            </p>
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={attachLiveLedger}
              onChange={(e) => setAttachLiveLedger(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span className="text-xs text-slate-800 leading-relaxed">
              <strong className="block font-semibold">إرفاق سجل المتجر الحالي</strong>
              المبيعات والأرباح (مصري وإيطالي)، الوارد والصادر، ومستحقات الموظفين.
            </span>
          </label>

          {adHocContext && (
            <div className="border-t border-slate-200 pt-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  محتوى مُحوّل من الصوت أو الفيديو
                </span>
                <button
                  type="button"
                  onClick={() => setAdHocContext('')}
                  className="text-xs text-slate-500 hover:text-slate-900"
                >
                  مسح
                </button>
              </div>
              <p className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-600 line-clamp-4">
                {adHocContext}
              </p>
            </div>
          )}

          <div className="border-t border-slate-200 pt-4 space-y-2">
            <span className="block text-xs font-semibold text-slate-700">
              أسئلة تحليلية جاهزة
            </span>
            <div className="flex flex-col gap-1.5">
              {COMPLEX_STARTERS.map((starter) => (
                <button
                  key={starter.label}
                  type="button"
                  onClick={() => setQuery(starter.query)}
                  className="text-right rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  {starter.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <section
          aria-labelledby="thinking-composer-heading"
          className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="thinking-composer-heading" className="text-lg font-semibold text-slate-900">
              استشارة مالية وإدارية عميقة
            </h2>
            <span className="font-mono text-xs text-slate-500" dir="ltr">
              gemini-4-carbon · ThinkingLevel.HIGH
            </span>
          </div>

          <form onSubmit={handleRunThinking} className="space-y-4">
            <div>
              <label htmlFor="deep-query-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                السؤال أو المشكلة المراد تحليلها
              </label>
              <textarea
                id="deep-query-input"
                rows={5}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="اكتب سؤالك حول التسعير، السيولة، توزيع الذهب المصري والإيطالي، أو أجور العمال..."
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs sm:text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {attachLiveLedger ? 'البيانات الحية للمتجر مرفقة بالتحليل' : 'تحليل بدون إرفاق سجل المتجر'}
              </span>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{loading ? 'جاري التفكير العميق...' : 'تشغيل التحليل العميق'}</span>
              </button>
            </div>
          </form>

          {answer && (
            <div className="border-t border-slate-200 pt-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">نتيجة التحليل العميق</h3>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copied ? 'تم النسخ' : 'نسخ التقرير'}</span>
                </button>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                {answer}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
