import { useMemo, useState } from 'react';
import { MatrixRow } from '../utils/cashflowMatrix';
import { formatCurrency, FULL_MONTH_NAMES, MONTH_NAMES } from '../utils/defaults';

interface CategoryMonthlyStackedBarChartProps {
  year: number;
  incomeRows: MatrixRow[];
  expenseRows: MatrixRow[];
  currency: string;
  selectedMonths?: Set<number>;
  onSelectCategory?: (row: MatrixRow, monthIdx: number | null) => void;
}

// Cool color palette for Income (sky, teal, blue, cyan, indigo, emerald)
const INCOME_COLORS = [
  '#0284c7', // sky-600
  '#0d9488', // teal-600
  '#2563eb', // blue-600
  '#0891b2', // cyan-600
  '#4f46e5', // indigo-600
  '#059669', // emerald-600
  '#38bdf8', // sky-400
  '#14b8a6', // teal-500
  '#6366f1', // indigo-500
  '#3b82f6', // blue-500
  '#7c3aed', // violet-600
];

// Warm color palette for Expenses (rose, orange, amber, red, pink, crimson, gold)
const EXPENSE_COLORS = [
  '#e11d48', // rose-600
  '#ea580c', // orange-600
  '#d97706', // amber-600
  '#dc2626', // red-600
  '#db2777', // pink-600
  '#f59e0b', // amber-500
  '#f97316', // orange-500
  '#b91c1c', // red-700
  '#c2410c', // orange-700
  '#be123c', // rose-700
  '#fb7185', // rose-400
  '#ca8a04', // yellow-600
];

function formatCompactAxis(val: number, currency: string): string {
  const abs = Math.abs(val);
  if (abs >= 1000) {
    const k = val / 1000;
    const formatted = Math.abs(k) >= 10 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '');
    const symbol = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
    return `${symbol}${formatted}k`;
  }
  return formatCurrency(val, currency, { wholeDollars: true });
}

interface SegmentItem {
  row: MatrixRow;
  color: string;
  value: number;
  positiveValue: number;
}

export function CategoryMonthlyStackedBarChart({
  year,
  incomeRows,
  expenseRows,
  currency,
  selectedMonths,
  onSelectCategory,
}: CategoryMonthlyStackedBarChartProps) {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);

  const activeIncomeSeries = useMemo(() => {
    return incomeRows
      .filter(
        (r) =>
          !r.isChild &&
          (Math.abs(r.yearTotal) > 0.004 || r.months.some((v) => Math.abs(v) > 0.004))
      )
      .sort((a, b) => b.yearTotal - a.yearTotal)
      .map((row, idx) => ({
        row,
        color: INCOME_COLORS[idx % INCOME_COLORS.length],
      }));
  }, [incomeRows]);

  const activeExpenseSeries = useMemo(() => {
    return expenseRows
      .filter(
        (r) =>
          !r.isChild &&
          (Math.abs(r.yearTotal) > 0.004 || r.months.some((v) => Math.abs(v) > 0.004))
      )
      .sort((a, b) => b.yearTotal - a.yearTotal)
      .map((row, idx) => ({
        row,
        color: EXPENSE_COLORS[idx % EXPENSE_COLORS.length],
      }));
  }, [expenseRows]);

  const { monthData, maxScaleValue, grandTotalIncome, grandTotalExpenses } = useMemo(() => {
    let maxSingleBar = 100;

    const rows = MONTH_NAMES.map((label, mIdx) => {
      let incomeSum = 0;
      let expenseSum = 0;

      const incomeSegments: SegmentItem[] = [];
      for (const item of activeIncomeSeries) {
        const val = item.row.months[mIdx] ?? 0;
        const pos = Math.max(0, val);
        if (pos > 0.004) {
          incomeSum += pos;
          incomeSegments.push({
            row: item.row,
            color: item.color,
            value: val,
            positiveValue: pos,
          });
        }
      }

      const expenseSegments: SegmentItem[] = [];
      for (const item of activeExpenseSeries) {
        const val = item.row.months[mIdx] ?? 0;
        const pos = Math.max(0, val);
        if (pos > 0.004) {
          expenseSum += pos;
          expenseSegments.push({
            row: item.row,
            color: item.color,
            value: val,
            positiveValue: pos,
          });
        }
      }

      if (incomeSum > maxSingleBar) maxSingleBar = incomeSum;
      if (expenseSum > maxSingleBar) maxSingleBar = expenseSum;

      return {
        mIdx,
        label,
        incomeSum,
        expenseSum,
        netCashflow: incomeSum - expenseSum,
        incomeSegments,
        expenseSegments,
      };
    });

    const totalInc = rows.reduce((s, r) => s + r.incomeSum, 0);
    const totalExp = rows.reduce((s, r) => s + r.expenseSum, 0);

    return {
      monthData: rows,
      maxScaleValue: maxSingleBar,
      grandTotalIncome: totalInc,
      grandTotalExpenses: totalExp,
    };
  }, [activeIncomeSeries, activeExpenseSeries]);

  const fmt = (val: number, showPlus = false) =>
    formatCurrency(val, currency, { wholeDollars: true, showPlus });

  const hasMonthFilter = Boolean(selectedMonths && selectedMonths.size > 0 && selectedMonths.size < 12);
  const fallbackSelectedMonth =
    selectedMonths && selectedMonths.size === 1 ? Array.from(selectedMonths)[0] : null;
  const inspectMonth = hoveredMonth ?? fallbackSelectedMonth;

  const hoveredSeries = hoveredCatId
    ? activeIncomeSeries.find((s) => s.row.id === hoveredCatId) ??
      activeExpenseSeries.find((s) => s.row.id === hoveredCatId) ??
      null
    : null;

  const inspectMonthInfo = inspectMonth !== null ? monthData[inspectMonth] : null;

  return (
    <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Income and Expenses by Month ({year})
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Paired horizontal stacked bars for each month · Cool tones for Income, warm tones for Expenses · Click any segment to inspect
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 shrink-0">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 dark:bg-sky-500" />
            Income (Cool)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 dark:bg-rose-500" />
            Expenses (Warm)
          </span>
        </div>
      </div>

      {activeIncomeSeries.length === 0 && activeExpenseSeries.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">
          No income or expense category data in {year} matching your current filters.
        </div>
      ) : (
        <>
          {/* Hover / Active Month Readout Strip */}
          <div className="min-h-[28px] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 rounded-lg px-2.5 py-1">
            {inspectMonthInfo ? (
              <>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {FULL_MONTH_NAMES[inspectMonthInfo.mIdx]} {year}:
                </span>
                <span className="font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
                  In: {fmt(inspectMonthInfo.incomeSum)}
                </span>
                <span className="font-mono tabular-nums font-semibold text-rose-700 dark:text-rose-400">
                  Out: {fmt(inspectMonthInfo.expenseSum)}
                </span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    inspectMonthInfo.netCashflow >= 0
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  Net: {fmt(inspectMonthInfo.netCashflow, true)}
                </span>

                {hoveredSeries && (
                  (() => {
                    const val = hoveredSeries.row.months[inspectMonthInfo.mIdx] ?? 0;
                    const isIncome = hoveredSeries.row.flow === 'income';
                    const denom = isIncome
                      ? inspectMonthInfo.incomeSum
                      : inspectMonthInfo.expenseSum;
                    const pct = denom > 0 ? (Math.max(0, val) / denom) * 100 : 0;
                    return (
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums pl-1 border-l border-slate-200 dark:border-slate-700">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: hoveredSeries.color }}
                        />
                        <span className="font-sans font-medium text-slate-700 dark:text-slate-200">
                          {hoveredSeries.row.name}:
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {fmt(val)}
                        </span>
                        <span className="text-slate-400 dark:text-slate-500">
                          ({pct.toFixed(0)}%)
                        </span>
                      </span>
                    );
                  })()
                )}
              </>
            ) : hoveredSeries ? (
              <>
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: hoveredSeries.color }}
                />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {hoveredSeries.row.name}
                </span>
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {fmt(hoveredSeries.row.yearTotal)} in {year}
                </span>
                {hoveredSeries.row.flow === 'income' && grandTotalIncome > 0 && (
                  <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                    ({((hoveredSeries.row.yearTotal / grandTotalIncome) * 100).toFixed(1)}% of income)
                  </span>
                )}
                {hoveredSeries.row.flow === 'expense' && grandTotalExpenses > 0 && (
                  <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                    ({((hoveredSeries.row.yearTotal / grandTotalExpenses) * 100).toFixed(1)}% of expenses)
                  </span>
                )}
              </>
            ) : (
              <span className="text-slate-400 dark:text-slate-500">
                Hover over any month or category segment to inspect detailed numbers
              </span>
            )}
          </div>

          {/* Paired Horizontal Stacked Bars (12 Months) */}
          <div className="space-y-2">
            {/* Axis Scale Header */}
            <div className="flex items-center gap-2.5 text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 pb-0.5 border-b border-slate-100 dark:border-slate-800/80">
              <span className="w-14 sm:w-16 shrink-0" />
              <div className="flex-1 flex items-center justify-between px-1">
                <span>{formatCompactAxis(0, currency)}</span>
                <span>{formatCompactAxis(maxScaleValue * 0.25, currency)}</span>
                <span>{formatCompactAxis(maxScaleValue * 0.5, currency)}</span>
                <span>{formatCompactAxis(maxScaleValue * 0.75, currency)}</span>
                <span>{formatCompactAxis(maxScaleValue, currency)}</span>
              </div>
              <span className="w-24 sm:w-32 text-right shrink-0">Totals</span>
            </div>

            {monthData.map((m) => {
              const isSelected = Boolean(selectedMonths?.has(m.mIdx));
              const isHovered = hoveredMonth === m.mIdx;
              const isDimmedMonth = hasMonthFilter && !isSelected && !isHovered;

              const incTrackPct =
                maxScaleValue > 0 ? Math.min(100, (m.incomeSum / maxScaleValue) * 100) : 0;
              const expTrackPct =
                maxScaleValue > 0 ? Math.min(100, (m.expenseSum / maxScaleValue) * 100) : 0;

              return (
                <div
                  key={m.label}
                  onMouseEnter={() => setHoveredMonth(m.mIdx)}
                  onMouseLeave={() => {
                    setHoveredMonth(null);
                    setHoveredCatId(null);
                  }}
                  className={`flex items-center gap-2.5 px-2 py-1.5 rounded-xl transition-all ${
                    isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-500/35'
                      : isHovered
                      ? 'bg-slate-50 dark:bg-slate-800/50'
                      : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/25'
                  } ${isDimmedMonth ? 'opacity-35' : ''}`}
                >
                  {/* Month Label */}
                  <div className="w-14 sm:w-16 shrink-0 flex flex-col">
                    <span
                      className={`text-xs ${
                        isSelected || isHovered
                          ? 'font-bold text-blue-600 dark:text-blue-400'
                          : 'font-semibold text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {m.label}
                    </span>
                    <span
                      className={`font-mono text-[10px] tabular-nums font-semibold ${
                        m.netCashflow >= 0
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {fmt(m.netCashflow, true)}
                    </span>
                  </div>

                  {/* Dual Bar Tracks: Stacked Income and Stacked Expenses */}
                  <div className="flex-1 space-y-1">
                    {/* Income Bar */}
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-400 w-6 shrink-0 text-right">
                        In
                      </span>
                      <div className="relative flex-1 h-3.5 bg-slate-100/90 dark:bg-slate-900/70 rounded-xs overflow-hidden flex items-center">
                        <div className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-slate-200/70 dark:bg-slate-800" />
                        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-slate-200/70 dark:bg-slate-800" />
                        <div className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-slate-200/70 dark:bg-slate-800" />

                        {m.incomeSum > 0 && (
                          <div
                            style={{ width: `${Math.max(incTrackPct, 0.5)}%` }}
                            className="relative h-full flex items-stretch overflow-hidden rounded-xs"
                          >
                            {m.incomeSegments.map((seg) => {
                              const segPctOfBar = (seg.positiveValue / m.incomeSum) * 100;
                              const isActiveCat = hoveredCatId === seg.row.id;
                              const isDimmedCat = hoveredCatId !== null && !isActiveCat;
                              return (
                                <button
                                  key={seg.row.id}
                                  type="button"
                                  title={`${m.label} Income · ${seg.row.name}: ${fmt(seg.value)}`}
                                  aria-label={`${FULL_MONTH_NAMES[m.mIdx]} ${seg.row.name}: ${fmt(seg.value)}`}
                                  style={{
                                    width: `${segPctOfBar}%`,
                                    backgroundColor: seg.color,
                                    opacity: isDimmedCat ? 0.22 : 1,
                                  }}
                                  onMouseEnter={() => setHoveredCatId(seg.row.id)}
                                  onMouseLeave={() => setHoveredCatId(null)}
                                  onClick={() => onSelectCategory?.(seg.row, m.mIdx)}
                                  className={`h-full border-r border-white/75 dark:border-[#161D22]/80 last:border-r-0 transition-opacity duration-150 ${
                                    isActiveCat ? 'brightness-110' : ''
                                  }`}
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Expenses Bar */}
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold text-rose-700 dark:text-rose-400 w-6 shrink-0 text-right">
                        Out
                      </span>
                      <div className="relative flex-1 h-3.5 bg-slate-100/90 dark:bg-slate-900/70 rounded-xs overflow-hidden flex items-center">
                        <div className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-slate-200/70 dark:bg-slate-800" />
                        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-slate-200/70 dark:bg-slate-800" />
                        <div className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-slate-200/70 dark:bg-slate-800" />

                        {m.expenseSum > 0 && (
                          <div
                            style={{ width: `${Math.max(expTrackPct, 0.5)}%` }}
                            className="relative h-full flex items-stretch overflow-hidden rounded-xs"
                          >
                            {m.expenseSegments.map((seg) => {
                              const segPctOfBar = (seg.positiveValue / m.expenseSum) * 100;
                              const isActiveCat = hoveredCatId === seg.row.id;
                              const isDimmedCat = hoveredCatId !== null && !isActiveCat;
                              return (
                                <button
                                  key={seg.row.id}
                                  type="button"
                                  title={`${m.label} Expense · ${seg.row.name}: ${fmt(seg.value)}`}
                                  aria-label={`${FULL_MONTH_NAMES[m.mIdx]} ${seg.row.name}: ${fmt(seg.value)}`}
                                  style={{
                                    width: `${segPctOfBar}%`,
                                    backgroundColor: seg.color,
                                    opacity: isDimmedCat ? 0.22 : 1,
                                  }}
                                  onMouseEnter={() => setHoveredCatId(seg.row.id)}
                                  onMouseLeave={() => setHoveredCatId(null)}
                                  onClick={() => onSelectCategory?.(seg.row, m.mIdx)}
                                  className={`h-full border-r border-white/75 dark:border-[#161D22]/80 last:border-r-0 transition-opacity duration-150 ${
                                    isActiveCat ? 'brightness-110' : ''
                                  }`}
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Amounts Column */}
                  <div className="w-24 sm:w-32 text-right shrink-0 space-y-0.5">
                    <p className="font-mono tabular-nums text-xs font-semibold text-sky-700 dark:text-sky-400 truncate">
                      +{fmt(m.incomeSum)}
                    </p>
                    <p className="font-mono tabular-nums text-xs font-semibold text-rose-700 dark:text-rose-400 truncate">
                      -{fmt(m.expenseSum)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Legends for Income and Expenses */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            {/* Income Legend */}
            {activeIncomeSeries.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                  Income Categories
                </span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {activeIncomeSeries.map((item) => {
                    const isActive = hoveredCatId === item.row.id;
                    const pct =
                      grandTotalIncome > 0
                        ? (item.row.yearTotal / grandTotalIncome) * 100
                        : 0;
                    return (
                      <button
                        key={item.row.id}
                        type="button"
                        onMouseEnter={() => setHoveredCatId(item.row.id)}
                        onMouseLeave={() => setHoveredCatId(null)}
                        onClick={() => onSelectCategory?.(item.row, fallbackSelectedMonth)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] inline-flex items-center gap-1.5 transition-colors ${
                          isActive
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold ring-1 ring-emerald-500/40'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.row.name}</span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 text-[10px]">
                          {fmt(item.row.yearTotal)} ({pct.toFixed(0)}%)
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Expenses Legend */}
            {activeExpenseSeries.length > 0 && (
              <div className="space-y-1 pt-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                  Expense Categories
                </span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {activeExpenseSeries.map((item) => {
                    const isActive = hoveredCatId === item.row.id;
                    const pct =
                      grandTotalExpenses > 0
                        ? (item.row.yearTotal / grandTotalExpenses) * 100
                        : 0;
                    return (
                      <button
                        key={item.row.id}
                        type="button"
                        onMouseEnter={() => setHoveredCatId(item.row.id)}
                        onMouseLeave={() => setHoveredCatId(null)}
                        onClick={() => onSelectCategory?.(item.row, fallbackSelectedMonth)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] inline-flex items-center gap-1.5 transition-colors ${
                          isActive
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold ring-1 ring-blue-500/40'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.row.name}</span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 text-[10px]">
                          {fmt(item.row.yearTotal)} ({pct.toFixed(0)}%)
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
