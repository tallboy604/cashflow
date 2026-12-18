import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Upload,
} from 'lucide-react';
import {
  Category,
  DrillDownContext,
  FlowType,
  Transaction,
} from '../types/finance';
import { computeAnnualCashflow, MatrixRow } from '../utils/cashflowMatrix';
import {
  formatCurrency,
  FULL_MONTH_NAMES,
  MONTH_NAMES,
} from '../utils/defaults';
import { exportCashflowByCategoryPdf } from '../utils/reportPdfExport';
import { TopCategoryMonthlyBarChart } from './TopCategoryMonthlyBarChart';

interface CashflowMatrixViewProps {
  yearTransactions: Transaction[];
  hasTransactions: boolean;
  availableYears: number[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  categories: Category[];
  currency: string;
  onDrillDown: (context: DrillDownContext) => void;
  onOpenImport: () => void;
  onGoToUncategorized: () => void;
  hideTitle?: boolean;
}

export function CashflowMatrixView({
  yearTransactions,
  hasTransactions,
  availableYears,
  selectedYear,
  onSelectYear,
  categories,
  currency,
  onDrillDown,
  onOpenImport,
  onGoToUncategorized,
  hideTitle = false,
}: CashflowMatrixViewProps) {
  const activeYear = selectedYear;

  const [expandedParents, setExpandedParents] = useState<Set<string>>(() => {
    return new Set(categories.filter((c) => !c.parentId).map((c) => c.id));
  });
  const [copiedTsv, setCopiedTsv] = useState(false);
  const [hideInactiveCategories, setHideInactiveCategories] = useState(true);

  const {
    incomeRows,
    expenseRows,
    incomeMonthTotals,
    expenseMonthTotals,
    netMonthTotals,
    totalIncome,
    totalExpenses,
    netCashflow,
    activeMonthCount,
    uncategorizedInYear,
  } = useMemo(
    () => computeAnnualCashflow(yearTransactions, categories),
    [yearTransactions, categories]
  );

  const { displayedIncomeRows, displayedExpenseRows } = useMemo(() => {
    const filterActive = (rows: MatrixRow[]): MatrixRow[] => {
      if (!hideInactiveCategories) return rows;
      const activeChildParents = new Set<string>();
      for (let i = 0; i < rows.length; i += 1) {
        const r = rows[i];
        if (r.isChild && r.parentId && r.txCount > 0) {
          activeChildParents.add(r.parentId);
        }
      }
      const next: MatrixRow[] = [];
      for (let i = 0; i < rows.length; i += 1) {
        const r = rows[i];
        if (r.txCount <= 0) continue;
        if (!r.isChild && r.isParent) {
          next.push({ ...r, isParent: activeChildParents.has(r.id) });
        } else {
          next.push(r);
        }
      }
      return next;
    };
    return {
      displayedIncomeRows: filterActive(incomeRows),
      displayedExpenseRows: filterActive(expenseRows),
    };
  }, [incomeRows, expenseRows, hideInactiveCategories]);

  const toggleParent = (id: string) => {
    setExpandedParents((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allParentIds = useMemo(
    () => categories.filter((c) => !c.parentId).map((c) => c.id),
    [categories]
  );

  const hasExpandedParents = expandedParents.size > 0;

  const toggleAllParents = () => {
    setExpandedParents(hasExpandedParents ? new Set() : new Set(allParentIds));
  };

  const buildCsvOrTsv = (sep: '\t' | ',') => {
    const esc = (val: string | number) => {
      const s = String(val);
      if (sep === ',' && (s.includes(',') || s.includes('"'))) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const header = ['Section', 'Category', ...MONTH_NAMES, 'Monthly Avg', 'Year Total']
      .map(esc)
      .join(sep);
    const lines = [header];

    const pushRow = (section: string, name: string, months: number[], total: number) => {
      lines.push(
        [
          section,
          name,
          ...months.map((v) => v.toFixed(2)),
          (total / activeMonthCount).toFixed(2),
          total.toFixed(2),
        ]
          .map(esc)
          .join(sep)
      );
    };

    for (const r of displayedIncomeRows) {
      pushRow('Income', r.isChild ? `  ${r.name}` : r.name, r.months, r.yearTotal);
    }
    pushRow('Income', 'Total Income', incomeMonthTotals, totalIncome);

    for (const r of displayedExpenseRows) {
      pushRow('Expense', r.isChild ? `  ${r.name}` : r.name, r.months, r.yearTotal);
    }
    pushRow('Expense', 'Total Expenses', expenseMonthTotals, totalExpenses);
    pushRow('Summary', 'Net Cashflow', netMonthTotals, netCashflow);

    return lines.join('\n');
  };

  const handleCopyTsv = async () => {
    try {
      await navigator.clipboard.writeText(buildCsvOrTsv('\t'));
      setCopiedTsv(true);
      setTimeout(() => setCopiedTsv(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadCsv = () => {
    const blob = new Blob([buildCsvOrTsv(',')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cashflow-${activeYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    const visibleInc = displayedIncomeRows.filter(
      (r) => !(r.isChild && r.parentId && !expandedParents.has(r.parentId))
    );
    const visibleExp = displayedExpenseRows.filter(
      (r) => !(r.isChild && r.parentId && !expandedParents.has(r.parentId))
    );
    const collapsedSubcategoryCount =
      displayedIncomeRows.length -
      visibleInc.length +
      (displayedExpenseRows.length - visibleExp.length);

    exportCashflowByCategoryPdf({
      year: activeYear,
      currency,
      displayedIncomeRows: visibleInc,
      displayedExpenseRows: visibleExp,
      incomeMonthTotals,
      expenseMonthTotals,
      netMonthTotals,
      totalIncome,
      totalExpenses,
      netCashflow,
      activeMonthCount,
      hideInactive: hideInactiveCategories,
      collapsedSubcategoryCount,
    });
  };

  const fmt = (amount: number, showPlus = false) =>
    formatCurrency(amount, currency, { wholeDollars: true, showPlus });

  const openCellDrillDown = (row: MatrixRow, monthIdx: number | null) => {
    const periodLabel =
      monthIdx !== null ? `${FULL_MONTH_NAMES[monthIdx]} ${activeYear}` : `${activeYear}`;
    onDrillDown({
      title: row.name,
      subtitle: periodLabel,
      year: activeYear,
      month: monthIdx,
      categoryId: row.isUncategorized ? 'uncategorized' : row.id,
      includeChildren: row.isParent,
      flowType: row.isUncategorized ? row.flow : 'all',
    });
  };

  const openMonthFlowDrillDown = (flow: FlowType | 'all', monthIdx: number | null, label: string) => {
    const periodLabel =
      monthIdx !== null ? `${FULL_MONTH_NAMES[monthIdx]} ${activeYear}` : `${activeYear}`;
    onDrillDown({
      title: label,
      subtitle: periodLabel,
      year: activeYear,
      month: monthIdx,
      categoryId: null,
      flowType: flow,
    });
  };

  if (!hasTransactions) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-50 tracking-tight">
            Cashflow by Category
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Category × month cashflow breakdown and spreadsheet export
          </p>
        </div>
        <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-4">
          <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100">
            Import your statements to build your cashflow matrix
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Once you import WealthSimple CSV or bank QFX files, your monthly category totals, averages, and drill-down cells appear here automatically.
          </p>
          <button
            type="button"
            onClick={onOpenImport}
            className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4" />
            Import CSV / QFX
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Page Header + Year + Export Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        {!hideTitle ? (
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50 tracking-tight">
              Cashflow by Category
            </h1>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {yearTransactions.length.toLocaleString()} transactions in {activeYear}
            </span>
            {uncategorizedInYear > 0 && (
              <>
                <span className="text-xs text-slate-400">·</span>
                <button
                  type="button"
                  onClick={onGoToUncategorized}
                  className="text-xs text-amber-700 dark:text-amber-400 font-medium hover:underline"
                >
                  {uncategorizedInYear.toLocaleString()} need categorization
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {yearTransactions.length.toLocaleString()} transactions in {activeYear}
            </span>
            {uncategorizedInYear > 0 && (
              <>
                <span className="text-xs text-slate-400">·</span>
                <button
                  type="button"
                  onClick={onGoToUncategorized}
                  className="text-xs text-amber-700 dark:text-amber-400 font-medium hover:underline"
                >
                  {uncategorizedInYear.toLocaleString()} need categorization
                </button>
              </>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Select matrix year"
            value={activeYear}
            onChange={(e) => onSelectYear(Number(e.target.value))}
            className="min-h-[36px] bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleCopyTsv}
            className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {copiedTsv ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied for Sheets
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy for Sheets
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer shadow-2xs"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Annual Category-by-Month Matrix */}
      <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              {activeYear} Cashflow by Category
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Tap any amount to drill down · Excluded transfers omitted
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={hideInactiveCategories}
                onChange={(e) => setHideInactiveCategories(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
              />
              <span>Active in {activeYear} only</span>
            </label>
            <button
              type="button"
              onClick={toggleAllParents}
              className="px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {hasExpandedParents ? 'Collapse sub-categories' : 'Expand sub-categories'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto thin-scrollbar">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-medium">
                <th className="sticky left-0 z-10 bg-slate-50 dark:bg-[#13191D] py-2 pl-3.5 pr-2 text-left min-w-[165px] border-r border-slate-200/70 dark:border-slate-800">
                  Category
                </th>
                {MONTH_NAMES.map((m, idx) => (
                  <th key={m} className="py-2 px-1.5 text-right min-w-[64px]">
                    <button
                      type="button"
                      onClick={() =>
                        openMonthFlowDrillDown('all', idx, `${FULL_MONTH_NAMES[idx]} ${activeYear}`)
                      }
                      className="hover:text-blue-600 dark:hover:text-blue-400 font-medium"
                    >
                      {m}
                    </button>
                  </th>
                ))}
                <th className="py-2 px-2.5 text-right min-w-[80px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800/60 border-l-2 border-slate-300 dark:border-slate-700 whitespace-nowrap">
                  Mo Avg
                </th>
                <th className="py-2 pl-2.5 pr-3.5 text-right min-w-[88px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/35 border-l border-slate-200 dark:border-slate-700">
                  Total
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {/* INCOME SECTION HEADER */}
              <tr className="bg-emerald-50/50 dark:bg-emerald-950/20">
                <td
                  colSpan={15}
                  className="py-1.5 px-3.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-400"
                >
                  Income
                </td>
              </tr>

              {displayedIncomeRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={15}
                    className="py-3 px-3.5 text-xs text-slate-400 dark:text-slate-500"
                  >
                    No active income categories in {activeYear}.
                  </td>
                </tr>
              ) : (
                displayedIncomeRows.map((row) => {
                  if (row.isChild && row.parentId && !expandedParents.has(row.parentId)) {
                    return null;
                  }
                  const isExpanded = expandedParents.has(row.id);
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="sticky left-0 z-10 bg-white dark:bg-[#161D22] py-1.5 pl-3.5 pr-2 border-r border-slate-200/70 dark:border-slate-800">
                        <div className="flex items-center">
                          {row.isParent ? (
                            <button
                              type="button"
                              onClick={() => toggleParent(row.id)}
                              aria-label={`Toggle ${row.name} sub-categories`}
                              className="-ml-1.5 mr-0.5 p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 shrink-0"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ) : row.isChild ? (
                            <span className="pl-7 pr-1 text-slate-400 shrink-0">↳</span>
                          ) : (
                            <span className="w-4 shrink-0" />
                          )}
                          <button
                            type="button"
                            onClick={() => openCellDrillDown(row, null)}
                            className={`text-left truncate hover:text-blue-600 dark:hover:text-blue-400 ${
                              row.isChild
                                ? 'text-slate-600 dark:text-slate-300'
                                : row.isUncategorized
                                ? 'text-amber-700 dark:text-amber-400 font-medium'
                                : 'font-medium text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {row.name}
                          </button>
                        </div>
                      </td>

                      {row.months.map((val, mIdx) => (
                        <td
                          key={mIdx}
                          className="py-1.5 px-1.5 text-right font-mono tabular-nums"
                        >
                          {Math.abs(val) > 0.004 ? (
                            <button
                              type="button"
                              onClick={() => openCellDrillDown(row, mIdx)}
                              className="text-emerald-700 dark:text-emerald-400 hover:underline"
                            >
                              {fmt(val)}
                            </button>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-700">—</span>
                          )}
                        </td>
                      ))}

                      <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-medium text-emerald-700/90 dark:text-emerald-400/90 bg-slate-50/80 dark:bg-slate-900/35 border-l-2 border-slate-300 dark:border-slate-700 whitespace-nowrap">
                        {Math.abs(row.yearTotal) > 0.004
                          ? fmt(row.yearTotal / activeMonthCount)
                          : <span className="text-slate-300 dark:text-slate-700">—</span>}
                      </td>

                      <td className="py-1.5 pl-2.5 pr-3.5 text-right font-mono tabular-nums font-bold bg-blue-50/40 dark:bg-blue-950/20 border-l border-slate-200 dark:border-slate-700">
                        {Math.abs(row.yearTotal) > 0.004 ? (
                          <button
                            type="button"
                            onClick={() => openCellDrillDown(row, null)}
                            className="text-emerald-700 dark:text-emerald-400 hover:underline"
                          >
                            {fmt(row.yearTotal)}
                          </button>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}

              {/* TOTAL INCOME ROW */}
              <tr className="bg-slate-50/90 dark:bg-slate-900/50 font-semibold border-t border-slate-200 dark:border-slate-700">
                <td className="sticky left-0 z-10 bg-slate-50 dark:bg-[#13191D] py-2 pl-3.5 pr-2 text-slate-900 dark:text-slate-100 border-r border-slate-200/70 dark:border-slate-800">
                  Total Income
                </td>
                {incomeMonthTotals.map((val, mIdx) => (
                  <td
                    key={mIdx}
                    className="py-2 px-1.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400"
                  >
                    {val > 0.004 ? fmt(val) : '—'}
                  </td>
                ))}
                <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 bg-slate-100 dark:bg-slate-800/70 border-l-2 border-slate-300 dark:border-slate-700 whitespace-nowrap">
                  {fmt(totalIncome / activeMonthCount)}
                </td>
                <td className="py-2 pl-2.5 pr-3.5 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300 bg-blue-50/80 dark:bg-blue-950/35 border-l border-slate-200 dark:border-slate-700">
                  {fmt(totalIncome)}
                </td>
              </tr>

              {/* EXPENSES SECTION HEADER */}
              <tr className="bg-slate-100/70 dark:bg-slate-800/40">
                <td
                  colSpan={15}
                  className="py-1.5 px-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  Expenses
                </td>
              </tr>

              {displayedExpenseRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={15}
                    className="py-3 px-3.5 text-xs text-slate-400 dark:text-slate-500"
                  >
                    No active expense categories in {activeYear}.
                  </td>
                </tr>
              ) : (
                displayedExpenseRows.map((row) => {
                  if (row.isChild && row.parentId && !expandedParents.has(row.parentId)) {
                    return null;
                  }
                  const isExpanded = expandedParents.has(row.id);
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="sticky left-0 z-10 bg-white dark:bg-[#161D22] py-1.5 pl-3.5 pr-2 border-r border-slate-200/70 dark:border-slate-800">
                        <div className="flex items-center">
                          {row.isParent ? (
                            <button
                              type="button"
                              onClick={() => toggleParent(row.id)}
                              aria-label={`Toggle ${row.name} sub-categories`}
                              className="-ml-1.5 mr-0.5 p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 shrink-0"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ) : row.isChild ? (
                            <span className="pl-7 pr-1 text-slate-400 shrink-0">↳</span>
                          ) : (
                            <span className="w-4 shrink-0" />
                          )}
                          <button
                            type="button"
                            onClick={() => openCellDrillDown(row, null)}
                            className={`text-left truncate hover:text-blue-600 dark:hover:text-blue-400 ${
                              row.isChild
                                ? 'text-slate-600 dark:text-slate-300'
                                : row.isUncategorized
                                ? 'text-amber-700 dark:text-amber-400 font-medium'
                                : 'font-medium text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {row.name}
                          </button>
                        </div>
                      </td>

                      {row.months.map((val, mIdx) => (
                        <td
                          key={mIdx}
                          className="py-1.5 px-1.5 text-right font-mono tabular-nums"
                        >
                          {Math.abs(val) > 0.004 ? (
                            <button
                              type="button"
                              onClick={() => openCellDrillDown(row, mIdx)}
                              className="text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
                            >
                              {fmt(val)}
                            </button>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-700">—</span>
                          )}
                        </td>
                      ))}

                      <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-900/35 border-l-2 border-slate-300 dark:border-slate-700 whitespace-nowrap">
                        {Math.abs(row.yearTotal) > 0.004
                          ? fmt(row.yearTotal / activeMonthCount)
                          : <span className="text-slate-300 dark:text-slate-700">—</span>}
                      </td>

                      <td className="py-1.5 pl-2.5 pr-3.5 text-right font-mono tabular-nums font-bold bg-blue-50/40 dark:bg-blue-950/20 border-l border-slate-200 dark:border-slate-700">
                        {Math.abs(row.yearTotal) > 0.004 ? (
                          <button
                            type="button"
                            onClick={() => openCellDrillDown(row, null)}
                            className="text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
                          >
                            {fmt(row.yearTotal)}
                          </button>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}

              {/* TOTAL EXPENSES ROW */}
              <tr className="bg-slate-50/90 dark:bg-slate-900/50 font-semibold border-t border-slate-200 dark:border-slate-700">
                <td className="sticky left-0 z-10 bg-slate-50 dark:bg-[#13191D] py-2 pl-3.5 pr-2 text-slate-900 dark:text-slate-100 border-r border-slate-200/70 dark:border-slate-800">
                  Total Expenses
                </td>
                {expenseMonthTotals.map((val, mIdx) => (
                  <td
                    key={mIdx}
                    className="py-2 px-1.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  >
                    {val > 0.004 ? fmt(val) : '—'}
                  </td>
                ))}
                <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/70 border-l-2 border-slate-300 dark:border-slate-700 whitespace-nowrap">
                  {fmt(totalExpenses / activeMonthCount)}
                </td>
                <td className="py-2 pl-2.5 pr-3.5 text-right font-mono tabular-nums font-bold text-slate-950 dark:text-white bg-blue-50/80 dark:bg-blue-950/35 border-l border-slate-200 dark:border-slate-700">
                  {fmt(totalExpenses)}
                </td>
              </tr>

              {/* NET CASHFLOW ROW */}
              <tr className="bg-blue-50/70 dark:bg-blue-950/30 font-bold border-t-2 border-slate-200 dark:border-slate-700">
                <td className="sticky left-0 z-10 bg-blue-50 dark:bg-[#131F33] py-2.5 pl-3.5 pr-2 text-slate-900 dark:text-slate-50 border-r border-slate-200/70 dark:border-slate-800">
                  Net Cashflow
                </td>
                {netMonthTotals.map((val, mIdx) => (
                  <td
                    key={mIdx}
                    className={`py-2.5 px-1.5 text-right font-mono tabular-nums ${
                      Math.abs(incomeMonthTotals[mIdx]) < 0.004 &&
                      Math.abs(expenseMonthTotals[mIdx]) < 0.004
                        ? 'text-slate-300 dark:text-slate-700 font-normal'
                        : val >= 0
                        ? 'text-blue-700 dark:text-blue-300'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {Math.abs(incomeMonthTotals[mIdx]) < 0.004 &&
                    Math.abs(expenseMonthTotals[mIdx]) < 0.004
                      ? '—'
                      : fmt(val, true)}
                  </td>
                ))}
                <td
                  className={`py-2.5 px-2.5 text-right font-mono tabular-nums bg-blue-100/60 dark:bg-blue-950/50 border-l-2 border-slate-300 dark:border-slate-700 whitespace-nowrap ${
                    netCashflow >= 0
                      ? 'text-blue-700 dark:text-blue-300'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {fmt(netCashflow / activeMonthCount, true)}
                </td>
                <td
                  className={`py-2.5 pl-2.5 pr-3.5 text-right font-mono tabular-nums bg-blue-100 dark:bg-blue-950/70 border-l border-slate-200 dark:border-slate-700 ${
                    netCashflow >= 0
                      ? 'text-blue-800 dark:text-blue-200'
                      : 'text-red-700 dark:text-red-300'
                  }`}
                >
                  {fmt(netCashflow, true)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Top-Level Categories Monthly Bar Chart */}
      <TopCategoryMonthlyBarChart
        year={activeYear}
        incomeRows={displayedIncomeRows}
        expenseRows={displayedExpenseRows}
        currency={currency}
        onSelectCategory={(row, mIdx) => openCellDrillDown(row, mIdx)}
      />
    </div>
  );
}
