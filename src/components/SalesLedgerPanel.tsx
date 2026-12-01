import { useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { TimePeriodBar } from './TimePeriodBar';
import {
  calculateSaleProfit,
  filterSales,
  formatMoney,
  getLocalTodayIso,
  summarizeSales,
  type BusinessConfig,
  type DateRangeFilter,
  type GoldOrigin,
  type KaratType,
  type ProductCategory,
  type ResolvedDateRange,
  type SaleEntry,
} from '../utils/goldBusinessLogic';

interface SalesLedgerPanelProps {
  config: BusinessConfig;
  sales: readonly SaleEntry[];
  dateFilter: DateRangeFilter;
  resolvedRange: ResolvedDateRange;
  availableMonths: readonly string[];
  onChangeDateFilter: (next: DateRangeFilter) => void;
  onAddSale: (sale: Omit<SaleEntry, 'id'>) => void;
  onUpdateSale: (sale: SaleEntry) => void;
  onDeleteSale: (id: string) => void;
  openModalSignal?: number;
}

export function SalesLedgerPanel({
  config,
  sales,
  dateFilter,
  resolvedRange,
  availableMonths,
  onChangeDateFilter,
  onAddSale,
  onUpdateSale,
  onDeleteSale,
  openModalSignal,
}: SalesLedgerPanelProps) {
  const [query, setQuery] = useState('');
  const [originFilter, setOriginFilter] = useState<'all' | GoldOrigin>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [editingSale, setEditingSale] = useState<SaleEntry | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [date, setDate] = useState(() => getLocalTodayIso());
  const [goldOrigin, setGoldOrigin] = useState<GoldOrigin>('ذهب مصري');
  const [productCategory, setProductCategory] = useState<ProductCategory>('أساور');
  const [karat, setKarat] = useState<KaratType>(config.egyptianDefaultKarat);
  const [itemName, setItemName] = useState('');
  const [weightGrams, setWeightGrams] = useState('12.5');
  const [quantity, setQuantity] = useState('4');
  const [saleRevenue, setSaleRevenue] = useState('');
  const [goldCost, setGoldCost] = useState('');
  const [laborAndOverheadCost, setLaborAndOverheadCost] = useState('0');
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const openNewModal = () => {
    setEditingSale(null);
    setDate(getLocalTodayIso());
    setGoldOrigin('ذهب مصري');
    setProductCategory('أساور');
    setKarat(config.egyptianDefaultKarat);
    setItemName('');
    setWeightGrams('10');
    setQuantity('1');
    setSaleRevenue('');
    setGoldCost('');
    setLaborAndOverheadCost('0');
    setCustomerName('');
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  useEffect(() => {
    if (openModalSignal && openModalSignal > 0) {
      openNewModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openModalSignal]);

  const openEditModal = (sale: SaleEntry) => {
    setEditingSale(sale);
    setDate(sale.date);
    setGoldOrigin(sale.goldOrigin);
    setProductCategory(sale.productCategory);
    setKarat(sale.karat);
    setItemName(sale.itemName);
    setWeightGrams(String(sale.weightGrams));
    setQuantity(String(sale.quantity));
    setSaleRevenue(String(sale.saleRevenue));
    setGoldCost(String(sale.goldCost));
    setLaborAndOverheadCost(String(sale.laborAndOverheadCost));
    setCustomerName(sale.customerName);
    setNotes(sale.notes);
    setFormError(null);
    setModalOpen(true);
  };

  const filtered = filterSales(sales, query, originFilter, categoryFilter);
  const filteredSummary = summarizeSales(filtered);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rev = Number(saleRevenue);
    const gCost = Number(goldCost);
    const lCost = Number(laborAndOverheadCost || 0);
    const wGrams = Number(weightGrams);
    const qty = Number(quantity);

    if (!itemName.trim()) {
      setFormError('اسم السوار أو المنتج مطلوب.');
      return;
    }
    if (!Number.isFinite(rev) || rev < 0 || !Number.isFinite(gCost) || gCost < 0) {
      setFormError('يرجى إدخال قيمة بيع وتكلفة ذهب صحيحة.');
      return;
    }
    if (!Number.isFinite(wGrams) || wGrams <= 0 || !Number.isFinite(qty) || qty <= 0) {
      setFormError('يجب أن يكون الوزن والكمية أكبر من صفر.');
      return;
    }

    const payload: Omit<SaleEntry, 'id'> = {
      date,
      goldOrigin,
      productCategory,
      karat,
      itemName: itemName.trim(),
      weightGrams: wGrams,
      quantity: Math.round(qty),
      saleRevenue: rev,
      goldCost: gCost,
      laborAndOverheadCost: Number.isFinite(lCost) ? lCost : 0,
      customerName: customerName.trim() || 'عميل مباشر',
      notes: notes.trim(),
    };

    if (editingSale) {
      onUpdateSale({ ...payload, id: editingSale.id });
    } else {
      onAddSale(payload);
    }
    setModalOpen(false);
  };

  const previewProfit =
    (Number(saleRevenue) || 0) -
    ((Number(goldCost) || 0) + (Number(laborAndOverheadCost) || 0));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            سجل المبيعات وأنواع الذهب
          </h1>
          <p className="mt-1 text-sm sm:text-base text-slate-600">
            إضافة وتعديل وحذف مبيعات الأساور والمنتجات الذهبية للذهب المصري والإيطالي مع حساب الربح الصافي تلقائياً.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>إضافة عملية بيع</span>
        </button>
      </div>

      <TimePeriodBar
        filter={dateFilter}
        resolvedRange={resolvedRange}
        availableMonths={availableMonths}
        onChange={onChangeDateFilter}
      />

      {/* Filtered Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">إيرادات السجل المفلتر</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {formatMoney(filteredSummary.totalRevenue, config.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">صافي الربح المفلتر</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
            {formatMoney(filteredSummary.totalProfit, config.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">نسبة الأساور والوزن</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {filteredSummary.braceletSharePercent.toFixed(1)}% · {filteredSummary.totalGrams.toFixed(1)} جم
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="تصفية حسب نوع الذهب">
            {(['all', 'ذهب مصري', 'ذهب إيطالي'] as const).map((origin) => (
              <button
                key={origin}
                type="button"
                onClick={() => setOriginFilter(origin)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  originFilter === origin
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {origin === 'all' ? 'كل الأنواع' : origin}
              </button>
            ))}
          </div>

          <select
            aria-label="تصفية حسب الفئة"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | ProductCategory)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">كل الفئات</option>
            <option value="أساور">أساور</option>
            <option value="خواتم وسلاسل">خواتم وسلاسل</option>
            <option value="طلبات خاصة">طلبات خاصة</option>
          </select>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="بحث في سجل المبيعات"
            placeholder="ابحث باسم السوار، العميل، الملاحظات..."
            className="w-full rounded-lg border border-slate-200 pr-9 pl-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Responsive Table (md+) and Stacked Cards (<md) */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">لا توجد مبيعات مطابقة للبحث.</p>
            <button
              type="button"
              onClick={openNewModal}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white"
            >
              تسجيل أول عملية بيع
            </button>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">التاريخ</th>
                    <th className="py-3 px-3">المنتج والعميل</th>
                    <th className="py-3 px-3">نوع الذهب</th>
                    <th className="py-3 px-3 text-left">الكمية / الوزن</th>
                    <th className="py-3 px-3 text-left">المبيعات</th>
                    <th className="py-3 px-3 text-left">التكلفة</th>
                    <th className="py-3 px-3 text-left">الربح الصافي</th>
                    <th className="py-3 px-4 text-left">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filtered.map((sale) => {
                    const cost = sale.goldCost + sale.laborAndOverheadCost;
                    const profit = calculateSaleProfit(sale);
                    return (
                      <tr key={sale.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          {sale.date}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-slate-900">{sale.itemName}</p>
                          <p className="text-xs text-slate-500">
                            {sale.productCategory} · {sale.customerName}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                          <span className="font-medium">{sale.goldOrigin}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono">{sale.karat}</span>
                        </td>
                        <td className="py-3 px-3 text-left font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {sale.quantity} قطعة · {sale.weightGrams} جم
                        </td>
                        <td className="py-3 px-3 text-left font-mono text-slate-900 tabular-nums whitespace-nowrap" dir="ltr">
                          {formatMoney(sale.saleRevenue, config.currency)}
                        </td>
                        <td className="py-3 px-3 text-left font-mono text-slate-600 tabular-nums whitespace-nowrap" dir="ltr">
                          {formatMoney(cost, config.currency)}
                        </td>
                        <td
                          dir="ltr"
                          className={`py-3 px-3 text-left font-mono font-semibold tabular-nums whitespace-nowrap ${
                            profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {formatMoney(profit, config.currency)}
                        </td>
                        <td className="py-3 px-4 text-left whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(sale)}
                              aria-label={`تعديل ${sale.itemName}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSale(sale.id)}
                              aria-label={`حذف ${sale.itemName}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden divide-y divide-slate-200">
              {filtered.map((sale) => {
                const profit = calculateSaleProfit(sale);
                return (
                  <li key={sale.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{sale.itemName}</p>
                        <p className="text-xs text-slate-500">
                          {sale.date} · {sale.goldOrigin} ({sale.karat})
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(sale)}
                          aria-label={`تعديل ${sale.itemName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSale(sale.id)}
                          aria-label={`حذف ${sale.itemName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-600 font-mono tabular-nums" dir="ltr">
                        المبيعات: {formatMoney(sale.saleRevenue, config.currency)}
                      </span>
                      <span className="font-mono font-semibold text-emerald-700 tabular-nums" dir="ltr">
                        الربح: {formatMoney(profit, config.currency)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      {/* Add / Edit Sale Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sale-modal-title"
        >
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h2 id="sale-modal-title" className="text-lg font-semibold text-slate-900">
                {editingSale ? 'تعديل عملية البيع' : 'تسجيل عملية بيع ذهب جديدة'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق نافذة البيع"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="sale-date" className="block text-xs font-medium text-slate-700 mb-1">
                    التاريخ
                  </label>
                  <input
                    id="sale-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="sale-origin" className="block text-xs font-medium text-slate-700 mb-1">
                    نوع الذهب
                  </label>
                  <select
                    id="sale-origin"
                    value={goldOrigin}
                    onChange={(e) => {
                      const val = e.target.value as GoldOrigin;
                      setGoldOrigin(val);
                      setKarat(val === 'ذهب مصري' ? config.egyptianDefaultKarat : config.italianDefaultKarat);
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="ذهب مصري">ذهب مصري</option>
                    <option value="ذهب إيطالي">ذهب إيطالي</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sale-karat" className="block text-xs font-medium text-slate-700 mb-1">
                    العيار
                  </label>
                  <select
                    id="sale-karat"
                    value={karat}
                    onChange={(e) => setKarat(e.target.value as KaratType)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="21K">عيار ٢١ (21K)</option>
                    <option value="18K">عيار ١٨ (18K)</option>
                    <option value="24K">عيار ٢٤ (24K)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sale-item-name" className="block text-xs font-medium text-slate-700 mb-1">
                    اسم السوار أو المنتج
                  </label>
                  <input
                    id="sale-item-name"
                    type="text"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="مثال: سوار عيار ٢١ مطروق"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="sale-category" className="block text-xs font-medium text-slate-700 mb-1">
                    الفئة
                  </label>
                  <select
                    id="sale-category"
                    value={productCategory}
                    onChange={(e) => setProductCategory(e.target.value as ProductCategory)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="أساور">أساور</option>
                    <option value="خواتم وسلاسل">خواتم وسلاسل</option>
                    <option value="طلبات خاصة">طلبات خاصة</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="sale-qty" className="block text-xs font-medium text-slate-700 mb-1">
                    الكمية (قطعة)
                  </label>
                  <input
                    id="sale-qty"
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="sale-weight" className="block text-xs font-medium text-slate-700 mb-1">
                    الوزن (جرام)
                  </label>
                  <input
                    id="sale-weight"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="sale-revenue" className="block text-xs font-medium text-slate-700 mb-1">
                    سعر البيع ({config.currency})
                  </label>
                  <input
                    id="sale-revenue"
                    type="number"
                    min="0"
                    value={saleRevenue}
                    onChange={(e) => setSaleRevenue(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="sale-gold-cost" className="block text-xs font-medium text-slate-700 mb-1">
                    تكلفة الذهب ({config.currency})
                  </label>
                  <input
                    id="sale-gold-cost"
                    type="number"
                    min="0"
                    value={goldCost}
                    onChange={(e) => setGoldCost(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sale-labor-cost" className="block text-xs font-medium text-slate-700 mb-1">
                    المصنعية والتشغيل ({config.currency})
                  </label>
                  <input
                    id="sale-labor-cost"
                    type="number"
                    min="0"
                    value={laborAndOverheadCost}
                    onChange={(e) => setLaborAndOverheadCost(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="sale-customer" className="block text-xs font-medium text-slate-700 mb-1">
                    اسم العميل / التاجر
                  </label>
                  <input
                    id="sale-customer"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="مثال: معرض سمير للمجوهرات"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sale-notes" className="block text-xs font-medium text-slate-700 mb-1">
                  ملاحظات
                </label>
                <input
                  id="sale-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="تفاصيل إضافية عن التسليم أو الدمغة..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-600">صافي الربح المحسوب</span>
                <span
                  dir="ltr"
                  className={`font-mono text-sm font-semibold tabular-nums ${
                    previewProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatMoney(previewProfit, config.currency)}
                </span>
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
                  className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
                >
                  {editingSale ? 'حفظ التعديلات' : 'حفظ البيع'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
