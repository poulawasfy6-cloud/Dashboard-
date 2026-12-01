export type DashboardSection =
  | 'overview'
  | 'sales'
  | 'transactions'
  | 'employees'
  | 'audio'
  | 'video'
  | 'thinking'
  | 'admin';

export type GoldOrigin = 'ذهب مصري' | 'ذهب إيطالي';
export type ProductCategory = 'أساور' | 'خواتم وسلاسل' | 'طلبات خاصة';
export type KaratType = '18K' | '21K' | '24K';
export type TransactionDirection = 'in' | 'out';
export type PaymentMethod = 'نقدي' | 'تحويل بنكي' | 'بطاقة';
export type PayModel = 'بالقطعة' | 'بالساعة' | 'يومية';
export type WorkStatus = 'غير مدفوع' | 'مدفوع';

export interface BusinessConfig {
  businessName: string;
  ownerNote: string;
  currency: 'EGP' | 'USD' | 'SAR' | 'AED' | 'EUR';
  egyptianDefaultKarat: KaratType;
  italianDefaultKarat: KaratType;
}

export interface SaleEntry {
  id: string;
  date: string;
  productCategory: ProductCategory;
  goldOrigin: GoldOrigin;
  karat: KaratType;
  itemName: string;
  weightGrams: number;
  quantity: number;
  saleRevenue: number;
  goldCost: number;
  laborAndOverheadCost: number;
  customerName: string;
  notes: string;
}

export interface TransactionEntry {
  id: string;
  date: string;
  direction: TransactionDirection;
  category: string;
  goldOrigin: GoldOrigin | 'عام';
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
}

export interface EmployeeProfile {
  id: string;
  name: string;
  role: string;
  payModel: PayModel;
  defaultRate: number;
  phoneOrNote: string;
}

export interface EmployeeWorkLog {
  id: string;
  date: string;
  employeeId: string;
  goldOrigin: GoldOrigin | 'عام';
  taskDescription: string;
  unitsCompleted: number;
  rateApplied: number;
  status: WorkStatus;
  paidDate?: string;
}

export interface SalesSummary {
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  marginPercent: number;
  totalUnits: number;
  totalGrams: number;
  braceletUnits: number;
  braceletSharePercent: number;
  egyptian: {
    revenue: number;
    cost: number;
    profit: number;
    grams: number;
    units: number;
    sharePercent: number;
  };
  italian: {
    revenue: number;
    cost: number;
    profit: number;
    grams: number;
    units: number;
    sharePercent: number;
  };
}

export interface CashflowSummary {
  totalIn: number;
  totalOut: number;
  netCashflow: number;
  inCount: number;
  outCount: number;
}

export interface EmployeePaySummary {
  employee: EmployeeProfile;
  totalUnits: number;
  totalEarned: number;
  totalPaid: number;
  amountOwed: number;
  unpaidLogsCount: number;
}

export type TimePeriodPreset =
  | 'today'
  | 'week'
  | 'month'
  | 'prevMonth'
  | 'customMonth'
  | 'customRange'
  | 'all';

export interface DateRangeFilter {
  preset: TimePeriodPreset;
  selectedMonth?: string;
  startDate?: string;
  endDate?: string;
}

export interface ResolvedDateRange {
  startDate: string | null;
  endDate: string | null;
  label: string;
  previousStartDate: string | null;
  previousEndDate: string | null;
  previousLabel: string | null;
}

export interface MetricDelta {
  current: number;
  previous: number;
  diff: number;
  percentChange: number | null;
}

export interface PeriodComparison {
  currentLabel: string;
  previousLabel: string | null;
  revenue: MetricDelta;
  profit: MetricDelta;
  units: MetricDelta;
  grams: MetricDelta;
  cashIn: MetricDelta;
  cashOut: MetricDelta;
  netCashflow: MetricDelta;
  egyptianProfit: MetricDelta;
  italianProfit: MetricDelta;
}

export interface MonthlyComparisonRow {
  monthKey: string;
  monthLabel: string;
  salesCount: number;
  units: number;
  grams: number;
  revenue: number;
  cost: number;
  profit: number;
  marginPercent: number;
  egyptianRevenue: number;
  italianRevenue: number;
  cashIn: number;
  cashOut: number;
  netCashflow: number;
  payrollEarned: number;
  profitDiffFromPrev: number | null;
  profitPercentFromPrev: number | null;
  revenuePercentFromPrev: number | null;
}

export type TrendGranularity = 'daily' | 'weekly' | 'monthly';

export interface TrendBucket {
  key: string;
  label: string;
  revenue: number;
  profit: number;
  cashIn: number;
  cashOut: number;
}

export const DEFAULT_BUSINESS_CONFIG: BusinessConfig = {
  businessName: 'مجوهرات وورشة النور',
  ownerNote: 'تخصص أساور الذهب المصري عيار ٢١ والإيطالي عيار ١٨',
  currency: 'EGP',
  egyptianDefaultKarat: '21K',
  italianDefaultKarat: '18K',
};

export const INITIAL_SALES: SaleEntry[] = [
  {
    id: 'sale-1',
    date: '2026-11-30',
    productCategory: 'أساور',
    goldOrigin: 'ذهب مصري',
    karat: '21K',
    itemName: 'سوار سادة مطروق عيار ٢١',
    weightGrams: 18.4,
    quantity: 12,
    saleRevenue: 82800,
    goldCost: 68200,
    laborAndOverheadCost: 3400,
    customerName: 'معرض سمير للمجوهرات',
    notes: 'توريد جملة مع التلميع الكامل',
  },
  {
    id: 'sale-2',
    date: '2026-11-30',
    productCategory: 'أساور',
    goldOrigin: 'ذهب إيطالي',
    karat: '18K',
    itemName: 'سوار ميلانيز إيطالي عيار ١٨',
    weightGrams: 11.2,
    quantity: 9,
    saleRevenue: 64800,
    goldCost: 50100,
    laborAndOverheadCost: 2900,
    customerName: 'بوتيك نادية',
    notes: 'قفل مخفي مزدوج',
  },
  {
    id: 'sale-3',
    date: '2026-11-29',
    productCategory: 'أساور',
    goldOrigin: 'ذهب مصري',
    karat: '21K',
    itemName: 'سوار حبل مجدول كلاسيك',
    weightGrams: 22.0,
    quantity: 15,
    saleRevenue: 99000,
    goldCost: 81400,
    laborAndOverheadCost: 4200,
    customerName: 'سوق الصاغة',
    notes: 'طلب أسبوعي متكرر',
  },
  {
    id: 'sale-4',
    date: '2026-11-29',
    productCategory: 'أساور',
    goldOrigin: 'ذهب إيطالي',
    karat: '18K',
    itemName: 'سوار هيرنجبون لونين إيطالي',
    weightGrams: 9.8,
    quantity: 8,
    saleRevenue: 57600,
    goldCost: 44600,
    laborAndOverheadCost: 2400,
    customerName: 'ليلى للإكسسوارات',
    notes: 'مرفق ببطاقات الدمغة',
  },
  {
    id: 'sale-5',
    date: '2026-11-28',
    productCategory: 'خواتم وسلاسل',
    goldOrigin: 'ذهب إيطالي',
    karat: '18K',
    itemName: 'طقم تعليقة وخاتم عيار ١٨',
    weightGrams: 6.4,
    quantity: 2,
    saleRevenue: 19200,
    goldCost: 15200,
    laborAndOverheadCost: 800,
    customerName: 'عميل مباشر',
    notes: 'مبيعات إضافية بجانب الأساور',
  },
  {
    id: 'sale-6',
    date: '2026-11-18',
    productCategory: 'أساور',
    goldOrigin: 'ذهب مصري',
    karat: '21K',
    itemName: 'سوار ليزر عيار ٢١',
    weightGrams: 16.0,
    quantity: 10,
    saleRevenue: 71000,
    goldCost: 59000,
    laborAndOverheadCost: 2800,
    customerName: 'مجوهرات التوحيد',
    notes: 'توريد منتصف الشهر',
  },
  {
    id: 'sale-7',
    date: '2026-10-27',
    productCategory: 'أساور',
    goldOrigin: 'ذهب مصري',
    karat: '21K',
    itemName: 'سوار مجدول مزدوج عيار ٢١',
    weightGrams: 34.5,
    quantity: 22,
    saleRevenue: 154000,
    goldCost: 129500,
    laborAndOverheadCost: 5800,
    customerName: 'معرض سمير للمجوهرات',
    notes: 'مبيعات أساور أكتوبر',
  },
  {
    id: 'sale-8',
    date: '2026-10-19',
    productCategory: 'أساور',
    goldOrigin: 'ذهب إيطالي',
    karat: '18K',
    itemName: 'سوار تنس وسادة إيطالي ١٨',
    weightGrams: 24.0,
    quantity: 16,
    saleRevenue: 126000,
    goldCost: 99200,
    laborAndOverheadCost: 4600,
    customerName: 'بوتيك نادية',
    notes: 'طلبية أكتوبر المعتادة',
  },
  {
    id: 'sale-9',
    date: '2026-10-08',
    productCategory: 'طلبات خاصة',
    goldOrigin: 'ذهب مصري',
    karat: '21K',
    itemName: 'غويشة نقش تراثي عيار ٢١',
    weightGrams: 8.5,
    quantity: 1,
    saleRevenue: 31500,
    goldCost: 26800,
    laborAndOverheadCost: 1100,
    customerName: 'عميل خاص',
    notes: 'طلب خاص مقاس كبير',
  },
  {
    id: 'sale-10',
    date: '2026-09-24',
    productCategory: 'أساور',
    goldOrigin: 'ذهب مصري',
    karat: '21K',
    itemName: 'سوار سادة خفيف عيار ٢١',
    weightGrams: 28.0,
    quantity: 18,
    saleRevenue: 124000,
    goldCost: 105000,
    laborAndOverheadCost: 4500,
    customerName: 'سوق الصاغة',
    notes: 'توريد سبتمبر',
  },
  {
    id: 'sale-11',
    date: '2026-09-12',
    productCategory: 'أساور',
    goldOrigin: 'ذهب إيطالي',
    karat: '18K',
    itemName: 'سوار مبروم إيطالي عيار ١٨',
    weightGrams: 19.5,
    quantity: 14,
    saleRevenue: 106000,
    goldCost: 85000,
    laborAndOverheadCost: 3900,
    customerName: 'ليلى للإكسسوارات',
    notes: 'دفعة بداية سبتمبر',
  },
];

export const INITIAL_TRANSACTIONS: TransactionEntry[] = [
  {
    id: 'tx-1',
    date: '2026-11-30',
    direction: 'in',
    category: 'مبيعات أساور',
    goldOrigin: 'ذهب مصري',
    description: 'معرض سمير للمجوهرات — ١٢ سوار ذهب مصري عيار ٢١',
    amount: 82800,
    paymentMethod: 'تحويل بنكي',
  },
  {
    id: 'tx-2',
    date: '2026-11-30',
    direction: 'in',
    category: 'مبيعات أساور',
    goldOrigin: 'ذهب إيطالي',
    description: 'بوتيك نادية — ٩ أساور ذهب إيطالي عيار ١٨',
    amount: 64800,
    paymentMethod: 'نقدي',
  },
  {
    id: 'tx-3',
    date: '2026-11-30',
    direction: 'out',
    category: 'شراء ذهب خام',
    goldOrigin: 'ذهب مصري',
    description: 'شراء سبيكة خام عيار ٢١ للتشغيل (٢٠ جرام)',
    amount: 68200,
    paymentMethod: 'تحويل بنكي',
  },
  {
    id: 'tx-4',
    date: '2026-11-30',
    direction: 'out',
    category: 'مستحقات موردين',
    goldOrigin: 'ذهب إيطالي',
    description: 'توريد أقفال وحلقات ذهب إيطالي عيار ١٨',
    amount: 32500,
    paymentMethod: 'تحويل بنكي',
  },
  {
    id: 'tx-5',
    date: '2026-11-29',
    direction: 'out',
    category: 'صرف مستحقات موظفين',
    goldOrigin: 'عام',
    description: 'تصفية دفعة شغل الصائغ حسن منصور',
    amount: 3600,
    paymentMethod: 'نقدي',
  },
  {
    id: 'tx-6',
    date: '2026-11-29',
    direction: 'out',
    category: 'مصاريف وتشغيل',
    goldOrigin: 'عام',
    description: 'مواد تلميع ومستلزمات التنظيف الأسبوعية',
    amount: 1450,
    paymentMethod: 'نقدي',
  },
  {
    id: 'tx-7',
    date: '2026-11-18',
    direction: 'in',
    category: 'مبيعات أساور',
    goldOrigin: 'ذهب مصري',
    description: 'تحصيل فاتورة مجوهرات التوحيد — ١٠ أساور عيار ٢١',
    amount: 71000,
    paymentMethod: 'تحويل بنكي',
  },
  {
    id: 'tx-8',
    date: '2026-10-27',
    direction: 'in',
    category: 'مبيعات أساور',
    goldOrigin: 'ذهب مصري',
    description: 'تحصيل مبيعات أكتوبر — معرض سمير وبوتيك نادية',
    amount: 280000,
    paymentMethod: 'تحويل بنكي',
  },
  {
    id: 'tx-9',
    date: '2026-10-20',
    direction: 'out',
    category: 'شراء ذهب خام',
    goldOrigin: 'ذهب مصري',
    description: 'توريد سبائك وخام ذهب لأعمال شهر أكتوبر',
    amount: 228700,
    paymentMethod: 'تحويل بنكي',
  },
  {
    id: 'tx-10',
    date: '2026-10-28',
    direction: 'out',
    category: 'صرف مستحقات موظفين',
    goldOrigin: 'عام',
    description: 'رواتب ومستحقات الورشة لشهر أكتوبر',
    amount: 11200,
    paymentMethod: 'نقدي',
  },
  {
    id: 'tx-11',
    date: '2026-09-25',
    direction: 'in',
    category: 'مبيعات أساور',
    goldOrigin: 'عام',
    description: 'إجمالي تحصيلات مبيعات سبتمبر',
    amount: 230000,
    paymentMethod: 'تحويل بنكي',
  },
  {
    id: 'tx-12',
    date: '2026-09-18',
    direction: 'out',
    category: 'شراء ذهب خام',
    goldOrigin: 'عام',
    description: 'شراء ذهب خام ومستلزمات ورشة سبتمبر',
    amount: 194500,
    paymentMethod: 'تحويل بنكي',
  },
];

export const INITIAL_EMPLOYEES: EmployeeProfile[] = [
  {
    id: 'emp-1',
    name: 'حسن منصور',
    role: 'صائغ رئيسي',
    payModel: 'بالقطعة',
    defaultRate: 300,
    phoneOrNote: 'تصنيع ولحام الأساور المصري عيار ٢١',
  },
  {
    id: 'emp-2',
    name: 'كريم السيد',
    role: 'فني تشطيب وتلميع',
    payModel: 'بالقطعة',
    defaultRate: 220,
    phoneOrNote: 'تركيب الأقفال وتلميع الذهب الإيطالي ١٨',
  },
  {
    id: 'emp-3',
    name: 'مريم عادل',
    role: 'مسؤولة المبيعات والوزن',
    payModel: 'يومية',
    defaultRate: 650,
    phoneOrNote: 'استقبال العملاء ومراجعة الفواتير والميزان',
  },
];

export const INITIAL_WORK_LOGS: EmployeeWorkLog[] = [
  {
    id: 'work-1',
    date: '2026-11-30',
    employeeId: 'emp-1',
    goldOrigin: 'ذهب مصري',
    taskDescription: 'تشكيل ولحام ١٢ سوار ذهب مصري عيار ٢١',
    unitsCompleted: 12,
    rateApplied: 300,
    status: 'غير مدفوع',
  },
  {
    id: 'work-2',
    date: '2026-11-30',
    employeeId: 'emp-2',
    goldOrigin: 'ذهب إيطالي',
    taskDescription: 'تركيب الأقفال والتلميع النهائي لـ ٩ أساور إيطالي',
    unitsCompleted: 9,
    rateApplied: 220,
    status: 'غير مدفوع',
  },
  {
    id: 'work-3',
    date: '2026-11-30',
    employeeId: 'emp-3',
    goldOrigin: 'عام',
    taskDescription: 'وردية مبيعات كاملة وتسليم طلبات الجملة',
    unitsCompleted: 1,
    rateApplied: 650,
    status: 'غير مدفوع',
  },
  {
    id: 'work-4',
    date: '2026-11-29',
    employeeId: 'emp-1',
    goldOrigin: 'ذهب مصري',
    taskDescription: 'إنهاء ١٢ سوار حبل مجدول عيار ٢١',
    unitsCompleted: 12,
    rateApplied: 300,
    status: 'مدفوع',
    paidDate: '2026-11-29',
  },
  {
    id: 'work-5',
    date: '2026-11-29',
    employeeId: 'emp-2',
    goldOrigin: 'ذهب إيطالي',
    taskDescription: 'تلميع ودمغ ٨ أساور هيرنجبون إيطالي',
    unitsCompleted: 8,
    rateApplied: 220,
    status: 'غير مدفوع',
  },
  {
    id: 'work-6',
    date: '2026-10-26',
    employeeId: 'emp-1',
    goldOrigin: 'ذهب مصري',
    taskDescription: 'تصنيع ٢٢ سوار مجدول عيار ٢١ (أكتوبر)',
    unitsCompleted: 22,
    rateApplied: 300,
    status: 'مدفوع',
    paidDate: '2026-10-28',
  },
  {
    id: 'work-7',
    date: '2026-10-26',
    employeeId: 'emp-2',
    goldOrigin: 'ذهب إيطالي',
    taskDescription: 'تلميع وتركيب أقفال ١٦ سوار إيطالي (أكتوبر)',
    unitsCompleted: 16,
    rateApplied: 220,
    status: 'مدفوع',
    paidDate: '2026-10-28',
  },
  {
    id: 'work-8',
    date: '2026-09-22',
    employeeId: 'emp-1',
    goldOrigin: 'ذهب مصري',
    taskDescription: 'تصنيع ١٨ سوار سادة عيار ٢١ (سبتمبر)',
    unitsCompleted: 18,
    rateApplied: 300,
    status: 'مدفوع',
    paidDate: '2026-09-28',
  },
];

export function calculateSaleProfit(
  sale: Pick<SaleEntry, 'saleRevenue' | 'goldCost' | 'laborAndOverheadCost'>,
): number {
  return sale.saleRevenue - (sale.goldCost + sale.laborAndOverheadCost);
}

export function summarizeSales(sales: readonly SaleEntry[]): SalesSummary {
  let totalRevenue = 0;
  let totalCost = 0;
  let totalUnits = 0;
  let totalGrams = 0;
  let braceletUnits = 0;

  const egyptian = { revenue: 0, cost: 0, profit: 0, grams: 0, units: 0, sharePercent: 0 };
  const italian = { revenue: 0, cost: 0, profit: 0, grams: 0, units: 0, sharePercent: 0 };

  for (const s of sales) {
    const cost = s.goldCost + s.laborAndOverheadCost;
    const profit = s.saleRevenue - cost;

    totalRevenue += s.saleRevenue;
    totalCost += cost;
    totalUnits += s.quantity;
    totalGrams += s.weightGrams;

    if (s.productCategory === 'أساور') {
      braceletUnits += s.quantity;
    }

    if (s.goldOrigin === 'ذهب مصري') {
      egyptian.revenue += s.saleRevenue;
      egyptian.cost += cost;
      egyptian.profit += profit;
      egyptian.grams += s.weightGrams;
      egyptian.units += s.quantity;
    } else {
      italian.revenue += s.saleRevenue;
      italian.cost += cost;
      italian.profit += profit;
      italian.grams += s.weightGrams;
      italian.units += s.quantity;
    }
  }

  const totalProfit = totalRevenue - totalCost;
  const marginPercent = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;
  const braceletSharePercent = totalUnits > 0 ? (braceletUnits / totalUnits) * 100 : 0;

  egyptian.sharePercent = totalRevenue > 0 ? (egyptian.revenue / totalRevenue) * 100 : 0;
  italian.sharePercent = totalRevenue > 0 ? (italian.revenue / totalRevenue) * 100 : 0;

  return {
    totalRevenue,
    totalCost,
    totalProfit,
    marginPercent,
    totalUnits,
    totalGrams,
    braceletUnits,
    braceletSharePercent,
    egyptian,
    italian,
  };
}

export function summarizeCashflow(transactions: readonly TransactionEntry[]): CashflowSummary {
  let totalIn = 0;
  let totalOut = 0;
  let inCount = 0;
  let outCount = 0;

  for (const tx of transactions) {
    if (tx.direction === 'in') {
      totalIn += tx.amount;
      inCount += 1;
    } else {
      totalOut += tx.amount;
      outCount += 1;
    }
  }

  return {
    totalIn,
    totalOut,
    netCashflow: totalIn - totalOut,
    inCount,
    outCount,
  };
}

export function summarizeEmployeePayroll(
  employees: readonly EmployeeProfile[],
  workLogs: readonly EmployeeWorkLog[],
): EmployeePaySummary[] {
  return employees.map((employee) => {
    const logs = workLogs.filter((l) => l.employeeId === employee.id);
    let totalUnits = 0;
    let totalEarned = 0;
    let totalPaid = 0;
    let unpaidLogsCount = 0;

    for (const log of logs) {
      const earned = log.unitsCompleted * log.rateApplied;
      totalUnits += log.unitsCompleted;
      totalEarned += earned;
      if (log.status === 'مدفوع') {
        totalPaid += earned;
      } else {
        unpaidLogsCount += 1;
      }
    }

    return {
      employee,
      totalUnits,
      totalEarned,
      totalPaid,
      amountOwed: Math.max(0, totalEarned - totalPaid),
      unpaidLogsCount,
    };
  });
}

export function formatMoney(
  amount: number,
  currency: BusinessConfig['currency'],
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = Math.abs(safe).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  const sign = safe < 0 ? '-' : '';
  switch (currency) {
    case 'EGP':
      return `${sign}${formatted} ج.م`;
    case 'SAR':
      return `${sign}${formatted} ر.س`;
    case 'AED':
      return `${sign}${formatted} د.إ`;
    case 'EUR':
      return `${sign}€${formatted}`;
    case 'USD':
    default:
      return `${sign}$${formatted}`;
  }
}

export function formatSignedAmount(
  amount: number,
  direction: TransactionDirection,
  currency: BusinessConfig['currency'],
): { numberPart: string; suffixPart: string } {
  const safe = Number.isFinite(amount) ? Math.abs(amount) : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  const sign = direction === 'in' ? '+' : '-';
  switch (currency) {
    case 'EGP':
      return { numberPart: `${sign}${formatted}`, suffixPart: 'ج.م' };
    case 'SAR':
      return { numberPart: `${sign}${formatted}`, suffixPart: 'ر.س' };
    case 'AED':
      return { numberPart: `${sign}${formatted}`, suffixPart: 'د.إ' };
    case 'EUR':
      return { numberPart: `${sign}€${formatted}`, suffixPart: '' };
    case 'USD':
    default:
      return { numberPart: `${sign}$${formatted}`, suffixPart: '' };
  }
}

export function buildBusinessAdvisorSnapshot(
  config: BusinessConfig,
  salesSummary: SalesSummary,
  cashflow: CashflowSummary,
  payroll: readonly EmployeePaySummary[],
): string {
  const totalOwed = payroll.reduce((sum, p) => sum + p.amountOwed, 0);
  const payrollLines = payroll
    .map(
      (p) =>
        `- ${p.employee.name} (${p.employee.role}، ${p.employee.payModel}): المستحق الكلي ${formatMoney(p.totalEarned, config.currency)}، المدفوع ${formatMoney(p.totalPaid, config.currency)}، المتبقي له ${formatMoney(p.amountOwed, config.currency)}`,
    )
    .join('\n');

  return [
    `اسم النشاط: ${config.businessName} (${config.ownerNote})`,
    `العملة: ${config.currency}`,
    `إجمالي الإيرادات: ${formatMoney(salesSummary.totalRevenue, config.currency)}`,
    `إجمالي التكلفة: ${formatMoney(salesSummary.totalCost, config.currency)}`,
    `صافي الربح: ${formatMoney(salesSummary.totalProfit, config.currency)} (هامش ربح ${salesSummary.marginPercent.toFixed(1)}%)`,
    `نسبة مبيعات الأساور: ${salesSummary.braceletSharePercent.toFixed(1)}% (${salesSummary.braceletUnits} من ${salesSummary.totalUnits} قطعة)`,
    `الذهب المصري: إيرادات ${formatMoney(salesSummary.egyptian.revenue, config.currency)}، ربح ${formatMoney(salesSummary.egyptian.profit, config.currency)}، وزن ${salesSummary.egyptian.grams.toFixed(1)} جرام`,
    `الذهب الإيطالي: إيرادات ${formatMoney(salesSummary.italian.revenue, config.currency)}، ربح ${formatMoney(salesSummary.italian.profit, config.currency)}، وزن ${salesSummary.italian.grams.toFixed(1)} جرام`,
    `المعاملات اليومية: الوارد ${formatMoney(cashflow.totalIn, config.currency)} | الصادر ${formatMoney(cashflow.totalOut, config.currency)} | الصافي ${formatMoney(cashflow.netCashflow, config.currency)}`,
    `إجمالي مستحقات الموظفين المتبقية: ${formatMoney(totalOwed, config.currency)}`,
    `تفاصيل الموظفين:\n${payrollLines}`,
  ].join('\n');
}

export function filterSales(
  sales: readonly SaleEntry[],
  query: string,
  originFilter: 'all' | GoldOrigin,
  categoryFilter: 'all' | ProductCategory,
): SaleEntry[] {
  const q = query.trim().toLowerCase();
  return sales.filter((s) => {
    if (originFilter !== 'all' && s.goldOrigin !== originFilter) return false;
    if (categoryFilter !== 'all' && s.productCategory !== categoryFilter) return false;
    if (!q) return true;
    return `${s.itemName} ${s.customerName} ${s.goldOrigin} ${s.karat} ${s.notes} ${s.date}`
      .toLowerCase()
      .includes(q);
  });
}

export function filterTransactions(
  transactions: readonly TransactionEntry[],
  query: string,
  directionFilter: 'all' | TransactionDirection,
): TransactionEntry[] {
  const q = query.trim().toLowerCase();
  return transactions.filter((t) => {
    if (directionFilter !== 'all' && t.direction !== directionFilter) return false;
    if (!q) return true;
    return `${t.description} ${t.category} ${t.goldOrigin} ${t.paymentMethod} ${t.date}`
      .toLowerCase()
      .includes(q);
  });
}

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function formatArabicMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!match) return monthKey;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const name = ARABIC_MONTHS[monthIdx];
  return name ? `${name} ${year}` : monthKey;
}

function parseIsoDateUtc(isoDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function formatUtcIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftIsoDays(isoDate: string, deltaDays: number): string {
  const d = parseIsoDateUtc(isoDate);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return formatUtcIsoDate(d);
}

export function getPreviousMonthKey(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!match) return monthKey;
  let year = Number(match[1]);
  let month = Number(match[2]) - 1;
  if (month < 1) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getMonthBounds(monthKey: string): { startDate: string; endDate: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!match) {
    const today = formatUtcIsoDate(new Date());
    return { startDate: today, endDate: today };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    startDate: `${match[1]}-${match[2]}-01`,
    endDate: `${match[1]}-${match[2]}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function getLocalTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function resolveDateRange(
  filter: DateRangeFilter,
  referenceDate: string = getLocalTodayIso(),
): ResolvedDateRange {
  const refMonth = referenceDate.slice(0, 7);

  switch (filter.preset) {
    case 'today': {
      const prevDay = shiftIsoDays(referenceDate, -1);
      return {
        startDate: referenceDate,
        endDate: referenceDate,
        label: `اليوم (${referenceDate})`,
        previousStartDate: prevDay,
        previousEndDate: prevDay,
        previousLabel: `الأمس (${prevDay})`,
      };
    }
    case 'week': {
      const start = shiftIsoDays(referenceDate, -6);
      const prevEnd = shiftIsoDays(start, -1);
      const prevStart = shiftIsoDays(prevEnd, -6);
      return {
        startDate: start,
        endDate: referenceDate,
        label: `آخر ٧ أيام (${start} ← ${referenceDate})`,
        previousStartDate: prevStart,
        previousEndDate: prevEnd,
        previousLabel: `الـ ٧ أيام السابقة (${prevStart} ← ${prevEnd})`,
      };
    }
    case 'month': {
      const bounds = getMonthBounds(refMonth);
      const prevMonthKey = getPreviousMonthKey(refMonth);
      const prevBounds = getMonthBounds(prevMonthKey);
      return {
        startDate: bounds.startDate,
        endDate: bounds.endDate,
        label: `هذا الشهر (${formatArabicMonthLabel(refMonth)})`,
        previousStartDate: prevBounds.startDate,
        previousEndDate: prevBounds.endDate,
        previousLabel: formatArabicMonthLabel(prevMonthKey),
      };
    }
    case 'prevMonth': {
      const targetMonth = getPreviousMonthKey(refMonth);
      const bounds = getMonthBounds(targetMonth);
      const twoMonthsAgo = getPreviousMonthKey(targetMonth);
      const prevBounds = getMonthBounds(twoMonthsAgo);
      return {
        startDate: bounds.startDate,
        endDate: bounds.endDate,
        label: `الشهر الماضي (${formatArabicMonthLabel(targetMonth)})`,
        previousStartDate: prevBounds.startDate,
        previousEndDate: prevBounds.endDate,
        previousLabel: formatArabicMonthLabel(twoMonthsAgo),
      };
    }
    case 'customMonth': {
      const targetMonth = /^\d{4}-\d{2}$/.test(filter.selectedMonth || '')
        ? (filter.selectedMonth as string)
        : refMonth;
      const bounds = getMonthBounds(targetMonth);
      const prevMonth = getPreviousMonthKey(targetMonth);
      const prevBounds = getMonthBounds(prevMonth);
      return {
        startDate: bounds.startDate,
        endDate: bounds.endDate,
        label: formatArabicMonthLabel(targetMonth),
        previousStartDate: prevBounds.startDate,
        previousEndDate: prevBounds.endDate,
        previousLabel: formatArabicMonthLabel(prevMonth),
      };
    }
    case 'customRange': {
      const rawStart = filter.startDate?.trim() || null;
      const rawEnd = filter.endDate?.trim() || null;
      const [startDate, endDate] =
        rawStart && rawEnd && rawStart > rawEnd ? [rawEnd, rawStart] : [rawStart, rawEnd];
      const label =
        startDate && endDate
          ? `من ${startDate} إلى ${endDate}`
          : startDate
            ? `من ${startDate}`
            : endDate
              ? `حتى ${endDate}`
              : 'فترة مخصصة';
      return {
        startDate,
        endDate,
        label,
        previousStartDate: null,
        previousEndDate: null,
        previousLabel: null,
      };
    }
    case 'all':
    default:
      return {
        startDate: null,
        endDate: null,
        label: 'كل السجل',
        previousStartDate: null,
        previousEndDate: null,
        previousLabel: null,
      };
  }
}

export function filterByDateRange<T extends { date: string }>(
  items: readonly T[],
  startDate: string | null,
  endDate: string | null,
): T[] {
  if (!startDate && !endDate) return [...items];
  return items.filter((item) => {
    if (startDate && item.date < startDate) return false;
    if (endDate && item.date > endDate) return false;
    return true;
  });
}

export function listAvailableMonths(
  sales: readonly SaleEntry[],
  transactions: readonly TransactionEntry[],
  workLogs: readonly EmployeeWorkLog[],
  referenceDate: string = getLocalTodayIso(),
): string[] {
  const set = new Set<string>([referenceDate.slice(0, 7)]);
  for (const s of sales) if (s.date.length >= 7) set.add(s.date.slice(0, 7));
  for (const t of transactions) if (t.date.length >= 7) set.add(t.date.slice(0, 7));
  for (const w of workLogs) if (w.date.length >= 7) set.add(w.date.slice(0, 7));
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getInitialDateFilter(
  sales: readonly SaleEntry[],
  transactions: readonly TransactionEntry[],
  referenceDate: string = getLocalTodayIso(),
): DateRangeFilter {
  const currentMonth = referenceDate.slice(0, 7);
  const hasCurrentMonthData =
    sales.some((s) => s.date.startsWith(currentMonth)) ||
    transactions.some((t) => t.date.startsWith(currentMonth));
  if (hasCurrentMonthData) {
    return { preset: 'month' };
  }
  const monthsWithData = new Set<string>();
  for (const s of sales) if (s.date.length >= 7) monthsWithData.add(s.date.slice(0, 7));
  for (const t of transactions) if (t.date.length >= 7) monthsWithData.add(t.date.slice(0, 7));
  const latest = Array.from(monthsWithData).sort((a, b) => b.localeCompare(a))[0];
  if (latest) {
    return { preset: 'customMonth', selectedMonth: latest };
  }
  return { preset: 'month' };
}

export function computeMetricDelta(current: number, previous: number): MetricDelta {
  const diff = current - previous;
  const percentChange =
    previous === 0 ? null : ((current - previous) / Math.abs(previous)) * 100;
  return { current, previous, diff, percentChange };
}

export function computePeriodComparison(
  sales: readonly SaleEntry[],
  transactions: readonly TransactionEntry[],
  filter: DateRangeFilter,
  referenceDate: string = getLocalTodayIso(),
): PeriodComparison {
  const resolved = resolveDateRange(filter, referenceDate);
  const currentSales = summarizeSales(
    filterByDateRange(sales, resolved.startDate, resolved.endDate),
  );
  const currentCash = summarizeCashflow(
    filterByDateRange(transactions, resolved.startDate, resolved.endDate),
  );

  const hasPrev = Boolean(resolved.previousStartDate || resolved.previousEndDate);
  const prevSales = hasPrev
    ? summarizeSales(
        filterByDateRange(sales, resolved.previousStartDate, resolved.previousEndDate),
      )
    : summarizeSales([]);
  const prevCash = hasPrev
    ? summarizeCashflow(
        filterByDateRange(transactions, resolved.previousStartDate, resolved.previousEndDate),
      )
    : summarizeCashflow([]);

  return {
    currentLabel: resolved.label,
    previousLabel: resolved.previousLabel,
    revenue: computeMetricDelta(currentSales.totalRevenue, prevSales.totalRevenue),
    profit: computeMetricDelta(currentSales.totalProfit, prevSales.totalProfit),
    units: computeMetricDelta(currentSales.totalUnits, prevSales.totalUnits),
    grams: computeMetricDelta(currentSales.totalGrams, prevSales.totalGrams),
    cashIn: computeMetricDelta(currentCash.totalIn, prevCash.totalIn),
    cashOut: computeMetricDelta(currentCash.totalOut, prevCash.totalOut),
    netCashflow: computeMetricDelta(currentCash.netCashflow, prevCash.netCashflow),
    egyptianProfit: computeMetricDelta(currentSales.egyptian.profit, prevSales.egyptian.profit),
    italianProfit: computeMetricDelta(currentSales.italian.profit, prevSales.italian.profit),
  };
}

export function buildMonthlyComparison(
  sales: readonly SaleEntry[],
  transactions: readonly TransactionEntry[],
  workLogs: readonly EmployeeWorkLog[],
): MonthlyComparisonRow[] {
  const monthKeys = new Set<string>();
  for (const s of sales) if (s.date.length >= 7) monthKeys.add(s.date.slice(0, 7));
  for (const t of transactions) if (t.date.length >= 7) monthKeys.add(t.date.slice(0, 7));
  for (const w of workLogs) if (w.date.length >= 7) monthKeys.add(w.date.slice(0, 7));

  const sortedAsc = Array.from(monthKeys).sort((a, b) => a.localeCompare(b));
  const rows: MonthlyComparisonRow[] = [];

  for (let i = 0; i < sortedAsc.length; i++) {
    const monthKey = sortedAsc[i];
    const monthSales = sales.filter((s) => s.date.startsWith(monthKey));
    const monthTx = transactions.filter((t) => t.date.startsWith(monthKey));
    const monthWork = workLogs.filter((w) => w.date.startsWith(monthKey));

    const salesSum = summarizeSales(monthSales);
    const cashSum = summarizeCashflow(monthTx);
    const payrollEarned = monthWork.reduce(
      (sum, w) => sum + w.unitsCompleted * w.rateApplied,
      0,
    );

    const prev = i > 0 ? rows[i - 1] : null;
    const profitDiffFromPrev = prev ? salesSum.totalProfit - prev.profit : null;
    const profitPercentFromPrev =
      prev && prev.profit !== 0
        ? ((salesSum.totalProfit - prev.profit) / Math.abs(prev.profit)) * 100
        : null;
    const revenuePercentFromPrev =
      prev && prev.revenue !== 0
        ? ((salesSum.totalRevenue - prev.revenue) / Math.abs(prev.revenue)) * 100
        : null;

    rows.push({
      monthKey,
      monthLabel: formatArabicMonthLabel(monthKey),
      salesCount: monthSales.length,
      units: salesSum.totalUnits,
      grams: salesSum.totalGrams,
      revenue: salesSum.totalRevenue,
      cost: salesSum.totalCost,
      profit: salesSum.totalProfit,
      marginPercent: salesSum.marginPercent,
      egyptianRevenue: salesSum.egyptian.revenue,
      italianRevenue: salesSum.italian.revenue,
      cashIn: cashSum.totalIn,
      cashOut: cashSum.totalOut,
      netCashflow: cashSum.netCashflow,
      payrollEarned,
      profitDiffFromPrev,
      profitPercentFromPrev,
      revenuePercentFromPrev,
    });
  }

  return rows.reverse();
}

function getWeekBucketKey(isoDate: string): string {
  const d = parseIsoDateUtc(isoDate);
  // Group weeks starting Saturday (common business week in Egypt/Arab world: day 6 -> 0)
  const day = d.getUTCDay();
  const diffToSaturday = (day + 1) % 7;
  d.setUTCDate(d.getUTCDate() - diffToSaturday);
  return formatUtcIsoDate(d);
}

export function buildTrendSeries(
  sales: readonly SaleEntry[],
  transactions: readonly TransactionEntry[],
  granularity: TrendGranularity,
  startDate: string | null = null,
  endDate: string | null = null,
): TrendBucket[] {
  const filteredSales = filterByDateRange(sales, startDate, endDate);
  const filteredTx = filterByDateRange(transactions, startDate, endDate);

  const map = new Map<string, TrendBucket>();
  const ensureBucket = (key: string): TrendBucket => {
    const existing = map.get(key);
    if (existing) return existing;
    const label =
      granularity === 'monthly'
        ? formatArabicMonthLabel(key)
        : granularity === 'weekly'
          ? `أسبوع ${key.slice(5)}`
          : key.slice(5);
    const created: TrendBucket = {
      key,
      label,
      revenue: 0,
      profit: 0,
      cashIn: 0,
      cashOut: 0,
    };
    map.set(key, created);
    return created;
  };

  const toKey = (isoDate: string): string => {
    if (granularity === 'monthly') return isoDate.slice(0, 7);
    if (granularity === 'weekly') return getWeekBucketKey(isoDate);
    return isoDate;
  };

  for (const s of filteredSales) {
    const bucket = ensureBucket(toKey(s.date));
    bucket.revenue += s.saleRevenue;
    bucket.profit += calculateSaleProfit(s);
  }

  for (const t of filteredTx) {
    const bucket = ensureBucket(toKey(t.date));
    if (t.direction === 'in') bucket.cashIn += t.amount;
    else bucket.cashOut += t.amount;
  }

  return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
}
