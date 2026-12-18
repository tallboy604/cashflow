import { CategoryComparisonRow } from '../utils/categoryComparison';
import { formatCurrency } from '../utils/defaults';

interface ComparisonChartSectionProps {
  flowFilter: 'expense' | 'income' | 'all';
  activeComparedYears: number[];
  focusYear: number;
  immediatePrior: number | null;
  topCategoriesForChart: CategoryComparisonRow[];
  maxChartBar: number;
  currency: string;
  onSelectCategory: (row: CategoryComparisonRow, year: number) => void;
}

function getYearBarColorClass(isFocus: boolean, idx: number, includeRing = false): string {
  if (isFocus) {
    return includeRing
      ? 'bg-blue-600 dark:bg-blue-500 ring-1 ring-blue-600/30'
      : 'bg-blue-600 dark:bg-blue-500';
  }
  if (idx === 1) return 'bg-slate-400/85 dark:bg-slate-500/85';
  if (idx === 2) return 'bg-slate-300 dark:bg-slate-600';
  return 'bg-slate-200 dark:bg-slate-700';
}

export function ComparisonChartSection({
  flowFilter,
  activeComparedYears,
  focusYear,
  immediatePrior,
  topCategoriesForChart,
  maxChartBar,
  currency,
  onSelectCategory,
}: ComparisonChartSectionProps) {
  if (topCategoriesForChart.length === 0) return null;

  const fmt = (val: number) => formatCurrency(val, currency, { wholeDollars: true });

  return (
    <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Top Categories: Monthly{' '}
            {flowFilter === 'income' ? 'Income' : flowFilter === 'all' ? 'Cashflow' : 'Spending'}{' '}
            Comparison
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            All top-level categories across compared years · Current year highlighted in blue (click
            category to inspect)
          </p>
        </div>

        {/* Year Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400 font-mono">
          {activeComparedYears.map((yr, idx) => {
            const isFocus = yr === focusYear;
            return (
              <span key={yr} className="inline-flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-xs ${getYearBarColorClass(isFocus, idx, true)}`} />
                <span
                  className={
                    isFocus
                      ? 'font-bold text-blue-700 dark:text-blue-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {yr}
                  {isFocus ? ' (Current)' : ''}
                </span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 pt-1">
        {topCategoriesForChart.map((cat) => (
          <div key={cat.id} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => onSelectCategory(cat, focusYear)}
                className="font-medium text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 truncate text-left"
              >
                {cat.name}
              </button>
              <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-400 shrink-0">
                <span className="font-semibold text-blue-700 dark:text-blue-400">
                  {fmt(cat.focusYearAvg)}/mo
                </span>
                {cat.diffVsPrevYear !== null && (
                  <span
                    className={`text-[10px] font-semibold ${
                      cat.diffVsPrevYear > 0
                        ? cat.flow === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                        : cat.flow === 'income'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    ({cat.diffVsPrevYear > 0 ? '+' : ''}
                    {fmt(cat.diffVsPrevYear)} vs {immediatePrior})
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              {activeComparedYears.map((yr, idx) => {
                const stat = cat.byYear.get(yr);
                const avg = stat?.monthlyAvg ?? 0;
                const pct = avg > 0 ? Math.max(2, Math.min(100, (avg / maxChartBar) * 100)) : 0;
                const isFocus = yr === focusYear;

                return (
                  <div key={yr} className="flex items-center gap-2 text-[10px] font-mono">
                    <span
                      className={`w-8 shrink-0 tabular-nums ${
                        isFocus
                          ? 'font-bold text-blue-700 dark:text-blue-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {yr}
                    </span>
                    <div className="flex-1 h-2.5 flex items-center">
                      <div
                        className={`w-full bg-slate-100 dark:bg-slate-800/80 rounded-full overflow-hidden ${
                          isFocus ? 'h-2.5' : 'h-1.5'
                        }`}
                      >
                        {pct > 0 && (
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full transition-all duration-200 ${getYearBarColorClass(
                              isFocus,
                              idx
                            )}`}
                          />
                        )}
                      </div>
                    </div>
                    <span
                      className={`w-16 text-right tabular-nums shrink-0 ${
                        isFocus
                          ? 'font-bold text-slate-900 dark:text-slate-100'
                          : 'font-normal text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {fmt(avg)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
