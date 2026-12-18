import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronRight } from 'lucide-react';
import { CategoryComparisonRow } from '../utils/categoryComparison';
import { formatCurrency } from '../utils/defaults';

interface ComparisonTableRowProps {
  row: CategoryComparisonRow;
  focusYear: number;
  priorYears: number[];
  showPriorMultiYearAvg: boolean;
  immediatePrior: number | null;
  currency: string;
  isCollapsed: boolean;
  onToggleCollapse: (id: string) => void;
  onDrillDown: (row: CategoryComparisonRow, year: number) => void;
}

export function ComparisonTableRow({
  row,
  focusYear,
  priorYears,
  showPriorMultiYearAvg,
  immediatePrior,
  currency,
  isCollapsed,
  onToggleCollapse,
  onDrillDown,
}: ComparisonTableRowProps) {
  const fmt = (val: number, showPlus = false) =>
    formatCurrency(val, currency, { wholeDollars: true, showPlus });

  const isParent = row.isParent;
  const isChild = row.isChild;
  const isExpense = row.flow === 'expense';
  const diff = row.diffVsPrevYear;
  const pct = row.percentChangeVsPrevYear;

  let diffColor = 'text-slate-400';
  if (diff !== null && Math.abs(diff) > 0.4) {
    if (isExpense) {
      diffColor =
        diff > 0
          ? 'text-rose-600 dark:text-rose-400 font-semibold'
          : 'text-emerald-700 dark:text-emerald-400 font-semibold';
    } else {
      diffColor =
        diff > 0
          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
          : 'text-rose-600 dark:text-rose-400 font-semibold';
    }
  }

  return (
    <tr
      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
        isParent ? 'font-semibold bg-slate-50/40 dark:bg-slate-900/20' : ''
      } ${isChild ? 'text-slate-600 dark:text-slate-300' : 'text-slate-900 dark:text-slate-100'}`}
    >
      <td className="py-2 px-3 font-sans">
        <div className="flex items-center gap-1.5 min-w-0">
          {isChild && (
            <span className="w-3.5 inline-block text-slate-300 dark:text-slate-700">└</span>
          )}
          {isParent ? (
            <button
              type="button"
              onClick={() => onToggleCollapse(row.id)}
              className="p-0.5 -ml-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded shrink-0"
              aria-label={isCollapsed ? `Expand ${row.name}` : `Collapse ${row.name}`}
            >
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onDrillDown(row, focusYear)}
            className="hover:text-blue-600 dark:hover:text-blue-400 truncate text-left"
            title={`${row.name} (Click to inspect transactions)`}
          >
            {row.name}
          </button>
          {row.isUncategorized && (
            <span className="text-[10px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900/60 px-1.5 py-0.2 rounded-md font-sans">
              uncat
            </span>
          )}
        </div>
      </td>

      <td className="py-2 px-3 text-right bg-blue-50/50 dark:bg-blue-950/30">
        <button
          type="button"
          onClick={() => onDrillDown(row, focusYear)}
          className="hover:underline hover:text-blue-600 dark:hover:text-blue-400 font-semibold"
        >
          {fmt(row.focusYearAvg)}
        </button>
      </td>

      {priorYears.map((yr) => {
        const stat = row.byYear.get(yr);
        const avg = stat?.monthlyAvg ?? 0;
        return (
          <td key={yr} className="py-2 px-3 text-right">
            <button
              type="button"
              disabled={!stat || stat.txCount === 0}
              onClick={() => onDrillDown(row, yr)}
              className="hover:underline disabled:opacity-40 disabled:hover:no-underline"
            >
              {fmt(avg)}
            </button>
          </td>
        );
      })}

      {showPriorMultiYearAvg && (
        <td className="py-2 px-3 text-right text-slate-500 font-medium">
          {row.priorYearsAvg !== null ? fmt(row.priorYearsAvg) : '—'}
        </td>
      )}

      {immediatePrior !== null && (
        <>
          <td className={`py-2 px-3 text-right ${diffColor}`}>
            {diff !== null && Math.abs(diff) > 0.4 ? (
              <span className="inline-flex items-center gap-0.5 justify-end">
                {diff > 0 ? (
                  <ArrowUpRight className="w-3 h-3 shrink-0" />
                ) : (
                  <ArrowDownRight className="w-3 h-3 shrink-0" />
                )}
                {fmt(diff, true)}
              </span>
            ) : diff !== null ? (
              '0'
            ) : (
              '—'
            )}
          </td>
          <td className={`py-2 px-3 text-right ${diffColor}`}>
            {pct !== null ? (
              <span>
                {pct > 0 ? '+' : ''}
                {pct.toFixed(0)}%
              </span>
            ) : diff !== null && diff > 0 ? (
              <span className="text-[10px] text-blue-600 dark:text-blue-400">new</span>
            ) : (
              '—'
            )}
          </td>
        </>
      )}
    </tr>
  );
}

interface ComparisonTotalsRowProps {
  variant: 'expense' | 'income';
  label: string;
  focusValue: number;
  priorYears: number[];
  monthlyAvgByYear: Map<number, number>;
  showPriorMultiYearAvg: boolean;
  immediatePrior: number | null;
  diff: number | null;
  percent: number | null;
  currency: string;
}

export function ComparisonTotalsRow({
  variant,
  label,
  focusValue,
  priorYears,
  monthlyAvgByYear,
  showPriorMultiYearAvg,
  immediatePrior,
  diff,
  percent,
  currency,
}: ComparisonTotalsRowProps) {
  const fmt = (val: number, showPlus = false) =>
    formatCurrency(val, currency, { wholeDollars: true, showPlus });

  const isExpense = variant === 'expense';
  const priorAvg =
    priorYears.reduce((sum, yr) => sum + (monthlyAvgByYear.get(yr) ?? 0), 0) /
    Math.max(1, priorYears.length);

  const deltaPositiveIsGood = !isExpense;
  const diffClass =
    ((diff ?? 0) > 0 && !deltaPositiveIsGood) || ((diff ?? 0) < 0 && deltaPositiveIsGood)
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-emerald-700 dark:text-emerald-400';

  const pctClass =
    ((percent ?? 0) > 0 && !deltaPositiveIsGood) ||
    ((percent ?? 0) < 0 && deltaPositiveIsGood)
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-emerald-700 dark:text-emerald-400';

  return (
    <tr className="bg-slate-50 dark:bg-slate-900/40 font-semibold border-t-2 border-slate-200 dark:border-slate-700">
      <td className="py-2.5 px-3 font-sans text-slate-900 dark:text-slate-100">{label}</td>
      <td
        className={`py-2.5 px-3 text-right bg-blue-50/70 dark:bg-blue-950/40 ${
          isExpense
            ? 'text-slate-900 dark:text-slate-100'
            : 'text-emerald-700 dark:text-emerald-400'
        }`}
      >
        {fmt(focusValue)}
      </td>
      {priorYears.map((yr) => (
        <td
          key={yr}
          className={`py-2.5 px-3 text-right ${
            isExpense
              ? 'text-slate-700 dark:text-slate-300'
              : 'text-emerald-700 dark:text-emerald-400'
          }`}
        >
          {fmt(monthlyAvgByYear.get(yr) ?? 0)}
        </td>
      ))}
      {showPriorMultiYearAvg && (
        <td
          className={`py-2.5 px-3 text-right ${
            isExpense ? 'text-slate-500' : 'text-emerald-700/80'
          }`}
        >
          {fmt(priorAvg)}
        </td>
      )}
      {immediatePrior !== null && (
        <>
          <td className={`py-2.5 px-3 text-right ${diffClass}`}>
            {diff !== null ? fmt(diff, true) : '—'}
          </td>
          <td className={`py-2.5 px-3 text-right ${pctClass}`}>
            {percent !== null
              ? `${percent > 0 ? '+' : ''}${percent.toFixed(1)}%`
              : '—'}
          </td>
        </>
      )}
    </tr>
  );
}
