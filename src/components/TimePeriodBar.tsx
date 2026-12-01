import { Calendar } from 'lucide-react';
import {
  formatArabicMonthLabel,
  getLocalTodayIso,
  type DateRangeFilter,
  type ResolvedDateRange,
  type TimePeriodPreset,
} from '../utils/goldBusinessLogic';

interface TimePeriodBarProps {
  filter: DateRangeFilter;
  resolvedRange: ResolvedDateRange;
  availableMonths: readonly string[];
  onChange: (next: DateRangeFilter) => void;
}

const PRESET_OPTIONS: ReadonlyArray<{ id: TimePeriodPreset; label: string }> = [
  { id: 'today', label: 'اليوم' },
  { id: 'week', label: 'آخر ٧ أيام' },
  { id: 'month', label: 'هذا الشهر' },
  { id: 'prevMonth', label: 'الشهر الماضي' },
  { id: 'customMonth', label: 'شهر محدد' },
  { id: 'customRange', label: 'من – إلى' },
  { id: 'all', label: 'كل السجل' },
];

export function TimePeriodBar({
  filter,
  resolvedRange,
  availableMonths,
  onChange,
}: TimePeriodBarProps) {
  const selectPreset = (preset: TimePeriodPreset) => {
    if (preset === 'customMonth') {
      onChange({
        preset,
        selectedMonth: filter.selectedMonth || availableMonths[0] || getLocalTodayIso().slice(0, 7),
      });
    } else if (preset === 'customRange') {
      const today = getLocalTodayIso();
      onChange({
        preset,
        startDate: filter.startDate || `${today.slice(0, 7)}-01`,
        endDate: filter.endDate || today,
      });
    } else {
      onChange({ ...filter, preset });
    }
  };

  return (
    <section
      aria-label="تصفية الفترة الزمنية"
      className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 shrink-0">
          <Calendar className="h-4 w-4 text-amber-700" aria-hidden="true" />
          <span>الفترة الزمنية:</span>
          <span className="font-medium text-slate-900">{resolvedRange.label}</span>
          {resolvedRange.previousLabel && (
            <span className="hidden sm:inline text-slate-500 font-normal">
              (مقارنةً بـ {resolvedRange.previousLabel})
            </span>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
          role="group"
          aria-label="اختيار الفترة الزمنية"
        >
          {PRESET_OPTIONS.map((opt) => {
            const active = filter.preset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectPreset(opt.id)}
                aria-pressed={active}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {filter.preset === 'customMonth' && (
        <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-100">
          <label htmlFor="period-month-select" className="text-xs font-medium text-slate-600">
            اختر الشهر:
          </label>
          <select
            id="period-month-select"
            value={filter.selectedMonth || availableMonths[0] || ''}
            onChange={(e) =>
              onChange({
                preset: 'customMonth',
                selectedMonth: e.target.value,
              })
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatArabicMonthLabel(m)} ({m})
              </option>
            ))}
          </select>

          <label htmlFor="period-month-picker" className="text-xs text-slate-500">
            أو اختر أي شهر آخر:
          </label>
          <input
            id="period-month-picker"
            type="month"
            value={filter.selectedMonth || ''}
            onChange={(e) =>
              onChange({
                preset: 'customMonth',
                selectedMonth: e.target.value,
              })
            }
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-mono text-slate-900"
          />
        </div>
      )}

      {filter.preset === 'customRange' && (
        <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <label htmlFor="period-start-date" className="text-xs font-medium text-slate-600">
              من تاريخ:
            </label>
            <input
              id="period-start-date"
              type="date"
              value={filter.startDate || ''}
              onChange={(e) =>
                onChange({
                  ...filter,
                  preset: 'customRange',
                  startDate: e.target.value,
                })
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-mono text-slate-900"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="period-end-date" className="text-xs font-medium text-slate-600">
              إلى تاريخ:
            </label>
            <input
              id="period-end-date"
              type="date"
              value={filter.endDate || ''}
              onChange={(e) =>
                onChange({
                  ...filter,
                  preset: 'customRange',
                  endDate: e.target.value,
                })
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-mono text-slate-900"
            />
          </div>
        </div>
      )}
    </section>
  );
}
