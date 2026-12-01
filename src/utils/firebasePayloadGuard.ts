import type {
  BusinessConfig,
  EmployeeProfile,
  EmployeeWorkLog,
  SaleEntry,
  TransactionEntry,
} from './goldBusinessLogic';

export const BLUEPRINT_LIMITS = {
  ADMIN_EMAIL_MAX: 160,
  ADMIN_NAME_MAX: 80,
  CLIENT_EMAIL_MAX: 160,
  CLIENT_USERNAME_MAX: 60,
  LICENSE_NOTE_MAX: 240,
  UID_MAX: 128,
  BUSINESS_NAME_MAX: 80,
  OWNER_NOTE_MAX: 180,
  ITEM_ID_MAX: 64,
  EMPLOYEES_MAX: 100,
  MONTH_KEYS_MAX: 120,
  MONTH_RECORDS_MAX: 500,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const MONTH_KEY_PATTERN = /^[0-9]{4}-(0[1-9]|1[0-2])$/;
export const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
export const ISO_DATE_PATTERN = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;

export const ALLOWED_CURRENCIES = new Set<BusinessConfig['currency']>([
  'EGP',
  'USD',
  'SAR',
  'AED',
  'EUR',
]);
export const ALLOWED_EGYPTIAN_KARATS = new Set(['21K', '24K', '18K']);
export const ALLOWED_ITALIAN_KARATS = new Set(['18K', '21K', '24K']);

export type LicenseStatus = 'active' | 'suspended' | 'sold';
export type PlanType = 'trial' | 'monthly' | 'lifetime';

export const ALLOWED_LICENSE_STATUSES = new Set<LicenseStatus>([
  'active',
  'suspended',
  'sold',
]);
export const ALLOWED_PLAN_TYPES = new Set<PlanType>([
  'trial',
  'monthly',
  'lifetime',
]);

export const INITIAL_ADMIN_EMAIL = 'poulawasfy6@gmail.com';
export const PRIMARY_WORKSPACE_ID = 'primary';

export interface SystemOwnershipRecord {
  adminEmail: string;
  adminName: string;
  previousAdminEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface ClientLicenseRecord {
  clientEmail: string;
  clientUsername: string;
  status: LicenseStatus;
  planType: PlanType;
  hasExpiry: boolean;
  expiresAtMs: number;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface WorkspaceRootPayload {
  ownerId: string;
  businessName: string;
  ownerNote: string;
  currency: BusinessConfig['currency'];
  egyptianDefaultKarat: BusinessConfig['egyptianDefaultKarat'];
  italianDefaultKarat: BusinessConfig['italianDefaultKarat'];
  employees: EmployeeProfile[];
  monthKeys: string[];
  updatedBy: string;
}

export interface MonthlyLedgerPayload {
  monthKey: string;
  ownerId: string;
  sales: SaleEntry[];
  transactions: TransactionEntry[];
  workLogs: EmployeeWorkLog[];
  updatedBy: string;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmailAddress(raw: string): boolean {
  const email = normalizeEmail(raw);
  return (
    email.length >= 5 &&
    email.length <= BLUEPRINT_LIMITS.ADMIN_EMAIL_MAX &&
    EMAIL_PATTERN.test(email)
  );
}

export function isValidIdString(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.UID_MAX &&
    ID_PATTERN.test(id)
  );
}

export function isValidMonthKey(monthKey: string): boolean {
  return (
    typeof monthKey === 'string' &&
    monthKey.length === 7 &&
    MONTH_KEY_PATTERN.test(monthKey)
  );
}

export function isLicenseCurrentlyValid(
  license: Pick<ClientLicenseRecord, 'clientEmail' | 'status' | 'hasExpiry' | 'expiresAtMs'>,
  userEmail: string,
  nowMs: number = Date.now(),
): { authorized: boolean; reason: 'ok' | 'unassigned' | 'email_mismatch' | 'suspended' | 'expired' } {
  const normalizedUser = normalizeEmail(userEmail);
  const normalizedClient = normalizeEmail(license.clientEmail);

  if (!normalizedClient) {
    return { authorized: false, reason: 'unassigned' };
  }
  if (normalizedUser !== normalizedClient) {
    return { authorized: false, reason: 'email_mismatch' };
  }
  if (license.status === 'suspended') {
    return { authorized: false, reason: 'suspended' };
  }
  if (license.hasExpiry && (!Number.isFinite(license.expiresAtMs) || license.expiresAtMs <= nowMs)) {
    return { authorized: false, reason: 'expired' };
  }
  return { authorized: true, reason: 'ok' };
}

export function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function sanitizeBusinessConfig(config: BusinessConfig): BusinessConfig {
  const businessName =
    sanitizeText(config.businessName, BLUEPRINT_LIMITS.BUSINESS_NAME_MAX) ||
    'مجوهرات وورشة النور';
  const ownerNote = sanitizeText(config.ownerNote, BLUEPRINT_LIMITS.OWNER_NOTE_MAX);
  const currency = ALLOWED_CURRENCIES.has(config.currency) ? config.currency : 'EGP';
  const egyptianDefaultKarat = ALLOWED_EGYPTIAN_KARATS.has(config.egyptianDefaultKarat)
    ? config.egyptianDefaultKarat
    : '21K';
  const italianDefaultKarat = ALLOWED_ITALIAN_KARATS.has(config.italianDefaultKarat)
    ? config.italianDefaultKarat
    : '18K';
  return {
    businessName,
    ownerNote,
    currency,
    egyptianDefaultKarat,
    italianDefaultKarat,
  };
}

export function validateSystemOwnershipInput(input: {
  adminEmail: string;
  adminName: string;
  previousAdminEmail?: string;
  updatedBy: string;
}): { ok: true; data: SystemOwnershipRecord } | { ok: false; error: string } {
  const adminEmail = normalizeEmail(input.adminEmail);
  const adminName = sanitizeText(input.adminName, BLUEPRINT_LIMITS.ADMIN_NAME_MAX);
  const previousAdminEmail = input.previousAdminEmail
    ? normalizeEmail(input.previousAdminEmail)
    : '';
  const updatedBy = input.updatedBy.trim();

  if (!isValidEmailAddress(adminEmail)) {
    return { ok: false, error: 'البريد الإلكتروني للأدمن غير صالح.' };
  }
  if (!adminName) {
    return { ok: false, error: 'اسم الأدمن مطلوب.' };
  }
  if (previousAdminEmail && !isValidEmailAddress(previousAdminEmail)) {
    return { ok: false, error: 'البريد الإلكتروني السابق غير صالح.' };
  }
  if (!isValidIdString(updatedBy)) {
    return { ok: false, error: 'معرف المستخدم غير صالح.' };
  }

  return {
    ok: true,
    data: {
      adminEmail,
      adminName,
      previousAdminEmail,
      updatedBy,
    },
  };
}

export function validateClientLicenseInput(input: {
  clientEmail: string;
  clientUsername: string;
  status: LicenseStatus;
  planType: PlanType;
  hasExpiry: boolean;
  expiresAtMs: number;
  note: string;
  updatedBy: string;
}): { ok: true; data: ClientLicenseRecord } | { ok: false; error: string } {
  const clientEmail = normalizeEmail(input.clientEmail);
  const clientUsername = sanitizeText(
    input.clientUsername,
    BLUEPRINT_LIMITS.CLIENT_USERNAME_MAX,
  );
  const note = sanitizeText(input.note, BLUEPRINT_LIMITS.LICENSE_NOTE_MAX);
  const updatedBy = input.updatedBy.trim();

  if (clientEmail && !isValidEmailAddress(clientEmail)) {
    return { ok: false, error: 'البريد الإلكتروني لحساب العميل غير صالح.' };
  }
  if (!clientUsername) {
    return { ok: false, error: 'اسم مستخدم العميل مطلوب.' };
  }
  if (!ALLOWED_LICENSE_STATUSES.has(input.status)) {
    return { ok: false, error: 'حالة الترخيص غير صالحة.' };
  }
  if (!ALLOWED_PLAN_TYPES.has(input.planType)) {
    return { ok: false, error: 'نوع الباقة غير صالح.' };
  }
  if (!Number.isFinite(input.expiresAtMs)) {
    return { ok: false, error: 'تاريخ انتهاء الترخيص غير صالح.' };
  }
  if (!isValidIdString(updatedBy)) {
    return { ok: false, error: 'معرف المستخدم غير صالح.' };
  }

  return {
    ok: true,
    data: {
      clientEmail,
      clientUsername,
      status: input.status,
      planType: input.planType,
      hasExpiry: Boolean(input.hasExpiry),
      expiresAtMs: input.expiresAtMs,
      note,
      updatedBy,
    },
  };
}

export function sanitizeEmployees(employees: readonly EmployeeProfile[]): EmployeeProfile[] {
  return employees
    .filter((e) => e && typeof e.id === 'string' && typeof e.name === 'string')
    .slice(0, BLUEPRINT_LIMITS.EMPLOYEES_MAX)
    .map((e) => ({
      id: sanitizeText(e.id, BLUEPRINT_LIMITS.ITEM_ID_MAX) || `emp-${Date.now()}`,
      name: sanitizeText(e.name, 80) || 'موظف',
      role: sanitizeText(e.role, 80),
      payModel: e.payModel,
      defaultRate: Number.isFinite(e.defaultRate) ? Math.max(0, e.defaultRate) : 0,
      phoneOrNote: sanitizeText(e.phoneOrNote, 120),
    }));
}

export function sanitizeSalesForMonth(sales: readonly SaleEntry[]): SaleEntry[] {
  return sales
    .filter((s) => s && typeof s.id === 'string' && ISO_DATE_PATTERN.test(s.date))
    .slice(0, BLUEPRINT_LIMITS.MONTH_RECORDS_MAX)
    .map((s) => ({
      id: sanitizeText(s.id, BLUEPRINT_LIMITS.ITEM_ID_MAX) || `sale-${Date.now()}`,
      date: s.date,
      productCategory: s.productCategory,
      goldOrigin: s.goldOrigin,
      karat: s.karat,
      itemName: sanitizeText(s.itemName, 120) || 'سوار ذهب',
      weightGrams: Number.isFinite(s.weightGrams) ? Math.max(0, s.weightGrams) : 0,
      quantity: Number.isFinite(s.quantity) ? Math.max(0, s.quantity) : 0,
      saleRevenue: Number.isFinite(s.saleRevenue) ? Math.max(0, s.saleRevenue) : 0,
      goldCost: Number.isFinite(s.goldCost) ? Math.max(0, s.goldCost) : 0,
      laborAndOverheadCost: Number.isFinite(s.laborAndOverheadCost)
        ? Math.max(0, s.laborAndOverheadCost)
        : 0,
      customerName: sanitizeText(s.customerName, 100),
      notes: sanitizeText(s.notes, 200),
    }));
}

export function sanitizeTransactionsForMonth(
  transactions: readonly TransactionEntry[],
): TransactionEntry[] {
  return transactions
    .filter((t) => t && typeof t.id === 'string' && ISO_DATE_PATTERN.test(t.date))
    .slice(0, BLUEPRINT_LIMITS.MONTH_RECORDS_MAX)
    .map((t) => ({
      id: sanitizeText(t.id, BLUEPRINT_LIMITS.ITEM_ID_MAX) || `tx-${Date.now()}`,
      date: t.date,
      direction: t.direction === 'out' ? 'out' : 'in',
      category: sanitizeText(t.category, 80) || 'أخرى',
      goldOrigin: t.goldOrigin,
      description: sanitizeText(t.description, 160),
      amount: Number.isFinite(t.amount) ? Math.max(0, t.amount) : 0,
      paymentMethod: t.paymentMethod,
    }));
}

export function sanitizeWorkLogsForMonth(
  workLogs: readonly EmployeeWorkLog[],
): EmployeeWorkLog[] {
  return workLogs
    .filter((w) => w && typeof w.id === 'string' && ISO_DATE_PATTERN.test(w.date))
    .slice(0, BLUEPRINT_LIMITS.MONTH_RECORDS_MAX)
    .map((w) => {
      const base: EmployeeWorkLog = {
        id: sanitizeText(w.id, BLUEPRINT_LIMITS.ITEM_ID_MAX) || `work-${Date.now()}`,
        date: w.date,
        employeeId: sanitizeText(w.employeeId, BLUEPRINT_LIMITS.ITEM_ID_MAX),
        goldOrigin: w.goldOrigin,
        taskDescription: sanitizeText(w.taskDescription, 140),
        unitsCompleted: Number.isFinite(w.unitsCompleted) ? Math.max(0, w.unitsCompleted) : 0,
        rateApplied: Number.isFinite(w.rateApplied) ? Math.max(0, w.rateApplied) : 0,
        status: w.status === 'مدفوع' ? 'مدفوع' : 'غير مدفوع',
      };
      if (w.paidDate && ISO_DATE_PATTERN.test(w.paidDate)) {
        base.paidDate = w.paidDate;
      }
      return base;
    });
}

export function groupLedgerByMonth(params: {
  sales: readonly SaleEntry[];
  transactions: readonly TransactionEntry[];
  workLogs: readonly EmployeeWorkLog[];
}): {
  monthKeys: string[];
  byMonth: Record<
    string,
    {
      sales: SaleEntry[];
      transactions: TransactionEntry[];
      workLogs: EmployeeWorkLog[];
    }
  >;
} {
  const byMonth: Record<
    string,
    {
      sales: SaleEntry[];
      transactions: TransactionEntry[];
      workLogs: EmployeeWorkLog[];
    }
  > = {};

  const ensureBucket = (monthKey: string) => {
    if (!byMonth[monthKey]) {
      byMonth[monthKey] = { sales: [], transactions: [], workLogs: [] };
    }
    return byMonth[monthKey];
  };

  for (const s of params.sales) {
    const mk = s.date.slice(0, 7);
    if (isValidMonthKey(mk)) {
      ensureBucket(mk).sales.push(s);
    }
  }
  for (const t of params.transactions) {
    const mk = t.date.slice(0, 7);
    if (isValidMonthKey(mk)) {
      ensureBucket(mk).transactions.push(t);
    }
  }
  for (const w of params.workLogs) {
    const mk = w.date.slice(0, 7);
    if (isValidMonthKey(mk)) {
      ensureBucket(mk).workLogs.push(w);
    }
  }

  const monthKeys = Object.keys(byMonth)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, BLUEPRINT_LIMITS.MONTH_KEYS_MAX);

  for (const mk of monthKeys) {
    byMonth[mk] = {
      sales: sanitizeSalesForMonth(byMonth[mk].sales),
      transactions: sanitizeTransactionsForMonth(byMonth[mk].transactions),
      workLogs: sanitizeWorkLogsForMonth(byMonth[mk].workLogs),
    };
  }

  return { monthKeys, byMonth };
}

export function mergeMonthlyLedgers(
  shards: readonly Pick<MonthlyLedgerPayload, 'sales' | 'transactions' | 'workLogs'>[],
): {
  sales: SaleEntry[];
  transactions: TransactionEntry[];
  workLogs: EmployeeWorkLog[];
} {
  const sales: SaleEntry[] = [];
  const transactions: TransactionEntry[] = [];
  const workLogs: EmployeeWorkLog[] = [];

  for (const shard of shards) {
    if (Array.isArray(shard.sales)) sales.push(...shard.sales);
    if (Array.isArray(shard.transactions)) transactions.push(...shard.transactions);
    if (Array.isArray(shard.workLogs)) workLogs.push(...shard.workLogs);
  }

  sales.sort((a, b) => b.date.localeCompare(a.date));
  transactions.sort((a, b) => b.date.localeCompare(a.date));
  workLogs.sort((a, b) => b.date.localeCompare(a.date));

  return { sales, transactions, workLogs };
}

export function buildWorkspaceRootPayload(params: {
  ownerId: string;
  config: BusinessConfig;
  employees: readonly EmployeeProfile[];
  monthKeys: readonly string[];
  updatedBy: string;
}): WorkspaceRootPayload {
  const safeConfig = sanitizeBusinessConfig(params.config);
  const safeMonthKeys = Array.from(
    new Set(params.monthKeys.filter((mk) => isValidMonthKey(mk))),
  )
    .sort((a, b) => b.localeCompare(a))
    .slice(0, BLUEPRINT_LIMITS.MONTH_KEYS_MAX);

  return {
    ownerId: isValidIdString(params.ownerId) ? params.ownerId : params.updatedBy,
    businessName: safeConfig.businessName,
    ownerNote: safeConfig.ownerNote,
    currency: safeConfig.currency,
    egyptianDefaultKarat: safeConfig.egyptianDefaultKarat,
    italianDefaultKarat: safeConfig.italianDefaultKarat,
    employees: sanitizeEmployees(params.employees),
    monthKeys: safeMonthKeys,
    updatedBy: params.updatedBy,
  };
}
