import {
  ArrowLeftRight,
  BrainCircuit,
  Coins,
  FileAudio,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  formatMoney,
  type BusinessConfig,
  type CashflowSummary,
  type DashboardSection,
  type EmployeePaySummary,
  type SalesSummary,
} from '../utils/goldBusinessLogic';

interface SidebarProps {
  config: BusinessConfig;
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  onQuickLogSale: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
  isAdmin: boolean;
  accountLabel: string;
  salesSummary: SalesSummary;
  cashflow: CashflowSummary;
  payroll: readonly EmployeePaySummary[];
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const BUSINESS_NAV: ReadonlyArray<{
  id: DashboardSection;
  label: string;
  caption: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'overview',
    label: 'نظرة عامة',
    caption: 'المبيعات والأرباح والذهب',
    icon: LayoutDashboard,
  },
  {
    id: 'sales',
    label: 'المبيعات وأنواع الذهب',
    caption: 'الذهب المصري والإيطالي',
    icon: Coins,
  },
  {
    id: 'transactions',
    label: 'المعاملات اليومية',
    caption: 'سجل الوارد والصادر',
    icon: ArrowLeftRight,
  },
  {
    id: 'employees',
    label: 'الموظفون والرواتب',
    caption: 'الأعمال المنجزة والمستحقات',
    icon: Users,
  },
];

const AI_NAV: ReadonlyArray<{
  id: DashboardSection;
  label: string;
  caption: string;
  icon: typeof FileAudio;
}> = [
  {
    id: 'audio',
    label: 'التفريغ الصوتي',
    caption: 'تسجيل الملاحظات بالصوت',
    icon: FileAudio,
  },
  {
    id: 'video',
    label: 'فحص الفيديو',
    caption: 'مراجعة مقاطع الأساور',
    icon: Video,
  },
  {
    id: 'thinking',
    label: 'المستشار الذكي العميق',
    caption: 'تحليل الأرباح والتسعير',
    icon: BrainCircuit,
  },
];

export function Sidebar({
  config,
  activeSection,
  onSelectSection,
  onQuickLogSale,
  onOpenSettings,
  onSignOut,
  isAdmin,
  accountLabel,
  salesSummary,
  cashflow,
  payroll,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const totalOwed = payroll.reduce((sum, item) => sum + item.amountOwed, 0);

  const handleNavigate = (section: DashboardSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const renderNavContent = () => (
    <div className="flex h-full flex-col justify-between bg-white border-l border-slate-200 px-4 py-5 overflow-y-auto">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2 px-1.5">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 truncate">
            {config.businessName}
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="إغلاق قائمة التنقل"
            className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onQuickLogSale();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-amber-800 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>تسجيل عملية بيع</span>
        </button>

        <nav aria-label="قائمة لوحة التحكم" className="space-y-5">
          <div>
            <p className="px-2 pb-1.5 text-xs font-semibold text-slate-400">
              دفتر الحسابات والورشة
            </p>
            <div className="space-y-1">
              {BUSINESS_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-start gap-3 rounded-lg px-3 py-2 text-right transition-colors ${
                      isActive
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isActive ? 'text-amber-700' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-tight whitespace-nowrap truncate">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500 truncate">
                        {item.caption}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="px-2 pb-1.5 text-xs font-semibold text-slate-400">
              أدوات الذكاء الاصطناعي
            </p>
            <div className="space-y-1">
              {AI_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-start gap-3 rounded-lg px-3 py-2 text-right transition-colors ${
                      isActive
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isActive ? 'text-blue-700' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-tight whitespace-nowrap truncate">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500 truncate">
                        {item.caption}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          {isAdmin && (
            <div>
              <p className="px-2 pb-1.5 text-xs font-semibold text-slate-400">
                الإدارة والترخيص
              </p>
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                aria-current={activeSection === 'admin' ? 'page' : undefined}
                className={`w-full flex items-start gap-3 rounded-lg px-3 py-2 text-right transition-colors ${
                  activeSection === 'admin'
                    ? 'bg-amber-50 text-amber-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <ShieldCheck
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    activeSection === 'admin' ? 'text-amber-700' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-tight whitespace-nowrap truncate">
                    لوحة تحكم الأدمن
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 truncate">
                    الترخيص وحساب العميل ونقل الملكية
                  </span>
                </span>
              </button>
            </div>
          )}
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-4 mt-5 space-y-3">
        <dl className="grid grid-cols-1 gap-2 px-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">صافي الربح</dt>
            <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
              {formatMoney(salesSummary.totalProfit, config.currency)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">صافي الخزينة</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatMoney(cashflow.netCashflow, config.currency)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">مستحقات الموظفين</dt>
            <dd className="font-mono font-semibold text-amber-700 tabular-nums">
              {formatMoney(totalOwed, config.currency)}
            </dd>
          </div>
        </dl>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إعدادات المتجر والبيانات</span>
          </button>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5">
            <span className="text-[11px] font-medium text-slate-600 truncate" dir="ltr">
              {accountLabel}
            </span>
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onSignOut();
              }}
              aria-label="تسجيل الخروج"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 shrink-0"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-screen">{renderNavContent()}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-start">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
            {renderNavContent()}
          </div>
        </div>
      )}
    </>
  );
}
