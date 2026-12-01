import { Menu, ShieldCheck } from 'lucide-react';
import type { DashboardSection } from '../utils/goldBusinessLogic';

interface TopBarProps {
  businessName: string;
  activeSection: DashboardSection;
  isAdmin: boolean;
  onOpenMobileMenu: () => void;
  onSelectSection: (section: DashboardSection) => void;
  onOpenSettings: () => void;
  onQuickLogSale: () => void;
}

const SECTION_TITLES: Record<DashboardSection, string> = {
  overview: 'نظرة عامة',
  sales: 'المبيعات وأنواع الذهب',
  transactions: 'المعاملات اليومية (الوارد والصادر)',
  employees: 'الموظفون والأعمال والمستحقات',
  audio: 'التفريغ الصوتي',
  video: 'فحص الفيديو',
  thinking: 'المستشار الذكي العميق',
  admin: 'لوحة تحكم الأدمن والترخيص',
};

export function TopBar({
  businessName,
  activeSection,
  isAdmin,
  onOpenMobileMenu,
  onSelectSection,
  onOpenSettings,
  onQuickLogSale,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="فتح قائمة التنقل"
          className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-sm min-w-0">
          <button
            type="button"
            onClick={() => onSelectSection('overview')}
            className="text-slate-500 hover:text-slate-900 font-medium truncate max-w-[150px] sm:max-w-xs transition-colors"
          >
            {businessName}
          </button>
          <span className="text-slate-300 shrink-0" aria-hidden="true">
            /
          </span>
          <span className="font-semibold text-slate-900 truncate">
            {SECTION_TITLES[activeSection]}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {isAdmin && (
          <button
            type="button"
            onClick={() => onSelectSection('admin')}
            className="hidden md:inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            <span>لوحة الأدمن</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          className="hidden sm:inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          تخصيص المتجر
        </button>

        <button
          type="button"
          onClick={onQuickLogSale}
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          + تسجيل بيع
        </button>
      </div>
    </header>
  );
}
