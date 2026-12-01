import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { TimePeriodBar } from './TimePeriodBar';
import {
  filterTransactions,
  formatMoney,
  formatSignedAmount,
  getLocalTodayIso,
  summarizeCashflow,
  type BusinessConfig,
  type DateRangeFilter,
  type GoldOrigin,
  type PaymentMethod,
  type ResolvedDateRange,
  type TransactionDirection,
  type TransactionEntry,
} from '../utils/goldBusinessLogic';

interface TransactionsPanelProps {
  config: BusinessConfig;
  transactions: readonly TransactionEntry[];
  dateFilter: DateRangeFilter;
  resolvedRange: ResolvedDateRange;
  availableMonths: readonly string[];
  onChangeDateFilter: (next: DateRangeFilter) => void;
  onAddTransaction: (tx: Omit<TransactionEntry, 'id'>) => void;
  onUpdateTransaction: (tx: TransactionEntry) => void;
  onDeleteTransaction: (id: string) => void;
  openModalSignal?: number;
}

const CATEGORIES = [
  'مبيعات أساور',
  'شراء ذهب خام',
  'مستحقات موردين',
  'صرف مستحقات موظفين',
  'مصاريف وتشغيل',
  'إيجار ومرافق',
  'تلميع وصيانة',
  'أخرى',
];

export function TransactionsPanel({
  config,
  transactions,
  dateFilter,
  resolvedRange,
  availableMonths,
  onChangeDateFilter,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  openModalSignal,
}: TransactionsPanelProps) {
  const [query, setQuery] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'all' | TransactionDirection>('all');
  const [editingTx, setEditingTx] = useState<TransactionEntry | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [date, setDate] = useState(() => getLocalTodayIso());
  const [direction, setDirection] = useState<TransactionDirection>('in');
  const [category, setCategory] = useState<string>('مبيعات أساور');
  const [goldOrigin, setGoldOrigin] = useState<GoldOrigin | 'عام'>('ذهب مصري');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('نقدي');
  const [formError, setFormError] = useState<string | null>(null);

  const openNewModal = () => {
    setEditingTx(null);
    setDate(getLocalTodayIso());
    setDirection('in');
    setCategory('مبيعات أساور');
    setGoldOrigin('ذهب مصري');
    setDescription('');
    setAmount('');
    setPaymentMethod('نقدي');
    setFormError(null);
    setModalOpen(true);
  };

  useEffect(() => {
    if (openModalSignal && openModalSignal > 0) {
      openNewModal();
    }
  }, [openModalSignal]);

  const openEditModal = (tx: TransactionEntry) => {
    setEditingTx(tx);
    setDate(tx.date);
    setDirection(tx.direction);
    setCategory(tx.category);
    setGoldOrigin(tx.goldOrigin);
    setDescription(tx.description);
    setAmount(String(tx.amount));
    setPaymentMethod(tx.paymentMethod);
    setFormError(null);
    setModalOpen(true);
  };

  const filtered = filterTransactions(transactions, query, directionFilter);
  const summary = summarizeCashflow(filtered);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!description.trim()) {
      setFormError('يرجى كتابة وصف المعاملة.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFormError('يرجى إدخال مبلغ صحيح أكبر من صفر.');
      return;
    }

    const payload: Omit<TransactionEntry, 'id'> = {
      date,
      direction,
      category,
      goldOrigin,
      description: description.trim(),
      amount: numAmount,
      paymentMethod,
    };

    if (editingTx) {
      onUpdateTransaction({ ...payload, id: editingTx.id });
    } else {
      onAddTransaction(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            المعاملات اليومية (الوارد والصادر)
          </h1>
          <p className="mt-1 text-sm sm:text-base text-slate-600">
            سجل يومي قابل للتعديل لكل الأموال الداخلة للخزينة والخارجة منها (ذهب، موردون، رواتب، مصاريف).
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>إضافة معاملة يومية</span>
        </button>
      </div>

      <TimePeriodBar
        filter={dateFilter}
        resolvedRange={resolvedRange}
        availableMonths={availableMonths}
        onChange={onChangeDateFilter}
      />

      {/* 3-card Cashflow Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">إجمالي الوارد (داخل)</p>
          {(() => {
            const signed = formatSignedAmount(summary.totalIn, 'in', config.currency);
            return (
              <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
                <span dir="ltr" className="inline-block">{signed.numberPart}</span>
                {signed.suffixPart ? <> <span>{signed.suffixPart}</span></> : null}
              </p>
            );
          })()}
          <p className="mt-1 text-xs text-slate-500 tabular-nums">{summary.inCount} عملية وارد</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">إجمالي الصادر (خارج)</p>
          {(() => {
            const signed = formatSignedAmount(summary.totalOut, 'out', config.currency);
            return (
              <p className="mt-1 font-mono text-xl font-semibold text-red-700 tabular-nums">
                <span dir="ltr" className="inline-block">{signed.numberPart}</span>
                {signed.suffixPart ? <> <span>{signed.suffixPart}</span></> : null}
              </p>
            );
          })()}
          <p className="mt-1 text-xs text-slate-500 tabular-nums">{summary.outCount} عملية صادر</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">صافي التدفق النقدي</p>
          <p
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              summary.netCashflow >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {formatMoney(summary.netCashflow, config.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">الفرق بين الوارد والصادر</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="تصفية اتجاه المعاملة">
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'in', label: 'الوارد (داخل)' },
              { id: 'out', label: 'الصادر (خارج)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDirectionFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                directionFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="بحث في المعاملات اليومية"
            placeholder="ابحث بالوصف، الفئة، طريقة الدفع..."
            className="w-full rounded-lg border border-slate-200 pr-9 pl-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Responsive Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">لا توجد معاملات مطابقة.</p>
            <button
              type="button"
              onClick={openNewModal}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white"
            >
              إضافة معاملة
            </button>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">التاريخ</th>
                    <th className="py-3 px-3">الحركة</th>
                    <th className="py-3 px-3">الوصف</th>
                    <th className="py-3 px-3">الفئة والنوع</th>
                    <th className="py-3 px-3">الدفع</th>
                    <th className="py-3 px-3 text-left">المبلغ</th>
                    <th className="py-3 px-4 text-left">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filtered.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {tx.date}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            tx.direction === 'in' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {tx.direction === 'in' ? (
                            <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{tx.direction === 'in' ? 'وارد' : 'صادر'}</span>
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900">
                        {tx.description}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {tx.category} · {tx.goldOrigin}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {tx.paymentMethod}
                      </td>
                      <td
                        className={`py-3 px-3 text-left font-mono font-semibold tabular-nums whitespace-nowrap ${
                          tx.direction === 'in' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {(() => {
                          const signed = formatSignedAmount(tx.amount, tx.direction, config.currency);
                          return (
                            <>
                              <span dir="ltr" className="inline-block">
                                {signed.numberPart}
                              </span>
                              {signed.suffixPart ? (
                                <>
                                  {' '}
                                  <span>{signed.suffixPart}</span>
                                </>
                              ) : null}
                            </>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-4 text-left whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            aria-label={`تعديل ${tx.description}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            aria-label={`حذف ${tx.description}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden divide-y divide-slate-200">
              {filtered.map((tx) => (
                <li key={tx.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{tx.description}</p>
                      <p className="text-xs text-slate-500">
                        {tx.date} · {tx.direction === 'in' ? 'وارد' : 'صادر'} · {tx.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(tx)}
                        aria-label={`تعديل ${tx.description}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx.id)}
                        aria-label={`حذف ${tx.description}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-slate-600">{tx.paymentMethod}</span>
                    {(() => {
                      const signed = formatSignedAmount(tx.amount, tx.direction, config.currency);
                      return (
                        <span
                          className={`font-mono font-semibold tabular-nums ${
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
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Add / Edit Transaction Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="tx-modal-title" className="text-lg font-semibold text-slate-900">
                {editingTx ? 'تعديل المعاملة' : 'تسجيل معاملة يومية'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق نافذة المعاملة"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tx-direction" className="block text-xs font-medium text-slate-700 mb-1">
                    اتجاه المبلغ
                  </label>
                  <select
                    id="tx-direction"
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as TransactionDirection)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="in">وارد (مبلغ داخل)</option>
                    <option value="out">صادر (مبلغ خارج)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="tx-date" className="block text-xs font-medium text-slate-700 mb-1">
                    التاريخ
                  </label>
                  <input
                    id="tx-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="tx-category" className="block text-xs font-medium text-slate-700 mb-1">
                    البند / الفئة
                  </label>
                  <select
                    id="tx-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tx-origin" className="block text-xs font-medium text-slate-700 mb-1">
                    نوع الذهب
                  </label>
                  <select
                    id="tx-origin"
                    value={goldOrigin}
                    onChange={(e) => setGoldOrigin(e.target.value as GoldOrigin | 'عام')}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="ذهب مصري">ذهب مصري</option>
                    <option value="ذهب إيطالي">ذهب إيطالي</option>
                    <option value="عام">عام</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="tx-method" className="block text-xs font-medium text-slate-700 mb-1">
                    طريقة الدفع
                  </label>
                  <select
                    id="tx-method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="نقدي">نقدي</option>
                    <option value="تحويل بنكي">تحويل بنكي</option>
                    <option value="بطاقة">بطاقة</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-700 mb-1">
                  المبلغ ({config.currency})
                </label>
                <input
                  id="tx-amount"
                  type="number"
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="tx-desc" className="block text-xs font-medium text-slate-700 mb-1">
                  الوصف التفصيلي
                </label>
                <input
                  id="tx-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="مثال: توريد دفعة أساور عيار ٢١ أو سداد مورد"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              {formError && (
                <p role="alert" className="text-xs text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  {editingTx ? 'حفظ التعديل' : 'حفظ المعاملة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
