import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Filter,
  Layers,
  RotateCcw,
  Search,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { Category, DrillDownContext, Transaction } from '../types/finance';
import {
  CategoryComparisonRow,
  computeCategoryMultiYearComparison,
} from '../utils/categoryComparison';
import { formatCurrency } from '../utils/defaults';
import { exportYoYComparisonPdf } from '../utils/reportPdfExport';
import { downloadCsvRows, serializeDelimitedRows } from '../utils/tabularExport';
import { CategoryFilterTree, getFilterCategoryIds } from './CategoryFilterTree';
import { ComparisonChartSection } from './ComparisonChartSection';
import { ComparisonTableRow, ComparisonTotalsRow } from './ComparisonTableRow';
import { ReportActionsBar } from './ReportActionsBar';

interface CategoryAveragesComparisonViewProps {
  transactionsByYear: Map<number, Transaction[]>;
  availableYears: number[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  categories: Category[];
  currency: string;
  onDrillDown: (context: DrillDownContext) => void;
  onOpenImport: () => void;
  onGoToUncategorized: () => void;
}

export function CategoryAveragesComparisonView({
  transactionsByYear,
  availableYears,
  selectedYear,
  onSelectYear,
  categories,
  currency,
  onDrillDown,
  onGoToUncategorized,
}: CategoryAveragesComparisonViewProps) {
  const focusYear = selectedYear;

  const priorAvailableYears = useMemo(
    () => availableYears.filter((y) => y < focusYear).sort((a, b) => b - a),
    [availableYears, focusYear]
  );

  const [selectedPriorYears, setSelectedPriorYears] = useState<number[]>(() =>
    priorAvailableYears.slice(0, 2)
  );
  const prevFocusYearRef = useRef<number>(focusYear);

  useEffect(() => {
    const focusChanged = prevFocusYearRef.current !== focusYear;
    prevFocusYearRef.current = focusYear;

    if (focusChanged) {
      setSelectedPriorYears(priorAvailableYears.slice(0, 2));
      return;
    }

    setSelectedPriorYears((prev) => {
      const valid = prev.filter((y) => priorAvailableYears.includes(y));
      if (valid.length === 0 && priorAvailableYears.length > 0) {
        return priorAvailableYears.slice(0, 2);
      }
      return valid;
    });
  }, [focusYear, priorAvailableYears]);

  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [flowFilter, setFlowFilter] = useState<'expense' | 'income' | 'all'>('expense');
  const [showInactive, setShowInactive] = useState(false);
  const [calcBasis, setCalcBasis] = useState<'active' | 'calendar'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedParents, setCollapsedParents] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<'spend' | 'diff_asc' | 'diff_desc' | 'name'>('spend');
  const { copied: copiedTsv, copyText } = useCopyToClipboard();

  const allFilterCategoryIds = useMemo(
    () => getFilterCategoryIds(categories, { includeExcluded: false, includeUncategorized: true }),
    [categories]
  );

  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string>>(() =>
    getFilterCategoryIds(categories, { includeExcluded: false, includeUncategorized: true })
  );

  useEffect(() => {
    setSelectedCategoryIds((prev) => {
      if (prev.size === 0 && categories.length > 0) {
        return getFilterCategoryIds(categories, { includeExcluded: false, includeUncategorized: true });
      }
      return prev;
    });
  }, [categories]);

  const totalFilterCategoryCount = allFilterCategoryIds.size;
  const selectedFilterCategoryCount = useMemo(() => {
    let count = 0;
    for (const id of allFilterCategoryIds) {
      if (selectedCategoryIds.has(id)) count += 1;
    }
    return count;
  }, [allFilterCategoryIds, selectedCategoryIds]);

  const isAllCategoriesSelected = selectedFilterCategoryCount >= totalFilterCategoryCount;

  const activeComparedYears = useMemo(() => {
    const validPriors = selectedPriorYears.filter((y) => y < focusYear);
    return [focusYear, ...validPriors].sort((a, b) => b - a);
  }, [focusYear, selectedPriorYears]);

  const summary = useMemo(() => {
    return computeCategoryMultiYearComparison(
      transactionsByYear,
      categories,
      focusYear,
      activeComparedYears,
      {
        calculationBasis: calcBasis,
        selectedCategoryIds: isAllCategoriesSelected ? undefined : selectedCategoryIds,
      }
    );
  }, [
    transactionsByYear,
    categories,
    focusYear,
    activeComparedYears,
    calcBasis,
    isAllCategoriesSelected,
    selectedCategoryIds,
  ]);

  const fmt = (val: number, showPlus = false) =>
    formatCurrency(val, currency, { wholeDollars: true, showPlus });

  const togglePriorYear = (year: number) => {
    setSelectedPriorYears((prev) =>
      prev.includes(year) ? prev.filter((y) => y !== year) : [...prev, year].sort((a, b) => b - a)
    );
  };

  const toggleParentCollapse = (id: string) => {
    setCollapsedParents((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const collapseAll = () => {
    const allParentIds = new Set<string>();
    for (const r of [...summary.expenseRows, ...summary.incomeRows]) {
      if (r.isParent) allParentIds.add(r.id);
    }
    setCollapsedParents(allParentIds);
  };

  const expandAll = () => {
    setCollapsedParents(new Set());
  };

  const processRows = (rows: CategoryComparisonRow[]) => {
    let filtered = rows;
    if (!showInactive) {
      filtered = filtered.filter((r) => r.hasActivityAnyYear);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchingIds = new Set<string>();
      for (const r of rows) {
        if (r.name.toLowerCase().includes(q)) {
          matchingIds.add(r.id);
          if (r.parentId) matchingIds.add(r.parentId);
        }
      }
      filtered = filtered.filter((r) => matchingIds.has(r.id));
    }

    filtered = filtered.filter((r) => {
      if (r.isChild && r.parentId && collapsedParents.has(r.parentId)) {
        return false;
      }
      return true;
    });

    if (sortBy !== 'name') {
      const topLevel = filtered.filter((r) => !r.isChild);
      const comparator = (a: CategoryComparisonRow, b: CategoryComparisonRow) => {
        if (sortBy === 'spend') return b.focusYearAvg - a.focusYearAvg;
        if (sortBy === 'diff_desc') return (b.diffVsPrevYear ?? 0) - (a.diffVsPrevYear ?? 0);
        if (sortBy === 'diff_asc') return (a.diffVsPrevYear ?? 0) - (b.diffVsPrevYear ?? 0);
        return 0;
      };

      topLevel.sort(comparator);

      const reordered: CategoryComparisonRow[] = [];
      for (const parent of topLevel) {
        reordered.push(parent);
        if (parent.isParent && !collapsedParents.has(parent.id)) {
          const children = filtered.filter((r) => r.parentId === parent.id);
          children.sort(comparator);
          for (const c of children) reordered.push(c);
        }
      }
      return reordered;
    }

    return filtered;
  };

  const displayedExpenseRows = useMemo(
    () => processRows(summary.expenseRows),
    [summary.expenseRows, showInactive, searchQuery, collapsedParents, sortBy]
  );

  const displayedIncomeRows = useMemo(
    () => processRows(summary.incomeRows),
    [summary.incomeRows, showInactive, searchQuery, collapsedParents, sortBy]
  );

  const inactiveExpenseCount = useMemo(
    () => summary.expenseRows.filter((r) => !r.hasActivityAnyYear).length,
    [summary.expenseRows]
  );
  const inactiveIncomeCount = useMemo(
    () => summary.incomeRows.filter((r) => !r.hasActivityAnyYear).length,
    [summary.incomeRows]
  );
  const totalInactiveCount = inactiveExpenseCount + inactiveIncomeCount;

  const topCategoriesForChart = useMemo(() => {
    const sourceRows =
      flowFilter === 'income'
        ? summary.incomeRows
        : flowFilter === 'all'
        ? [...summary.expenseRows, ...summary.incomeRows]
        : summary.expenseRows;

    return sourceRows
      .filter((r) => !r.isChild && (showInactive || r.hasActivityAnyYear))
      .sort(
        (a, b) =>
          b.focusYearAvg - a.focusYearAvg ||
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      );
  }, [summary.expenseRows, summary.incomeRows, flowFilter, showInactive]);

  const maxChartBar = useMemo(() => {
    let max = 100;
    for (const cat of topCategoriesForChart) {
      for (const y of activeComparedYears) {
        const val = cat.byYear.get(y)?.monthlyAvg ?? 0;
        if (val > max) max = val;
      }
    }
    return max;
  }, [topCategoriesForChart, activeComparedYears]);

  const openCellDrillDown = (row: CategoryComparisonRow, year: number) => {
    const stat = row.byYear.get(year);
    const subtitle = `${year} (${stat?.activeMonths ?? 1} active mo) · ${stat?.txCount ?? 0} tx`;
    onDrillDown({
      title: row.name,
      subtitle,
      year,
      month: null,
      categoryId: row.isUncategorized ? 'uncategorized' : row.id,
      includeChildren: row.isParent,
      flowType: row.isUncategorized ? row.flow : 'all',
    });
  };

  const openFlowYearDrillDown = (
    flow: 'income' | 'expense' | 'all',
    year: number,
    label: string
  ) => {
    onDrillDown({
      title: label,
      subtitle: `${year} full year`,
      year,
      month: null,
      categoryId: null,
      flowType: flow,
    });
  };

  const immediatePrior = summary.immediatePriorYear;
  const validPriorsList = useMemo(
    () => activeComparedYears.filter((y) => y !== focusYear),
    [activeComparedYears, focusYear]
  );
  const showPriorMultiYearAvg = activeComparedYears.length > 2;
  const totalTableColumns =
    2 + validPriorsList.length + (showPriorMultiYearAvg ? 1 : 0) + (immediatePrior !== null ? 2 : 0);

  const focusYearTransactions = useMemo(
    () => transactionsByYear.get(focusYear) ?? [],
    [transactionsByYear, focusYear]
  );

  const focusYearUncategorizedCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < focusYearTransactions.length; i += 1) {
      if (!focusYearTransactions[i].categoryId) count += 1;
    }
    return count;
  }, [focusYearTransactions]);

  const buildComparisonExportRows = (): Array<Array<string | number>> => {
    const rows: Array<Array<string | number>> = [
      [
        'Section',
        'Category',
        ...activeComparedYears.map((y) => `${y} Avg/Mo`),
        immediatePrior ? `Diff vs ${immediatePrior}` : 'Diff vs Prior',
        immediatePrior ? `% vs ${immediatePrior}` : '% vs Prior',
      ],
    ];

    const pushRow = (section: string, r: CategoryComparisonRow) => {
      const label = r.isChild ? `  ${r.name}` : r.name;
      const yearVals = activeComparedYears.map((y) =>
        (r.byYear.get(y)?.monthlyAvg ?? 0).toFixed(2)
      );
      const diff = r.diffVsPrevYear !== null ? r.diffVsPrevYear.toFixed(2) : '';
      const pct =
        r.percentChangeVsPrevYear !== null ? `${r.percentChangeVsPrevYear.toFixed(1)}%` : '';
      rows.push([section, label, ...yearVals, diff, pct]);
    };

    if (flowFilter !== 'income') {
      for (const r of displayedExpenseRows) pushRow('Expense', r);
    }
    if (flowFilter !== 'expense') {
      for (const r of displayedIncomeRows) pushRow('Income', r);
    }
    return rows;
  };

  const handleCopyTsv = () => {
    void copyText(serializeDelimitedRows(buildComparisonExportRows(), '\t'));
  };

  const handleDownloadCsv = () => {
    downloadCsvRows(buildComparisonExportRows(), `yoy-comparison-${focusYear}.csv`);
  };

  const handleExportPdf = () => {
    exportYoYComparisonPdf({
      focusYear,
      currency,
      summary,
      activeComparedYears,
      immediatePrior,
      flowFilter,
      calcBasis,
      displayedExpenseRows,
      displayedIncomeRows,
      selectedCategoryCount: selectedFilterCategoryCount,
      totalCategoryCount: totalFilterCategoryCount,
      searchQuery,
      showInactive,
    });
  };

  return (
    <div className="space-y-3.5">
      <ReportActionsBar
        year={focusYear}
        availableYears={availableYears}
        onSelectYear={onSelectYear}
        yearAriaLabel="Select comparison focus year"
        transactionCount={focusYearTransactions.length}
        uncategorizedCount={focusYearUncategorizedCount}
        onGoToUncategorized={onGoToUncategorized}
        summary={
          validPriorsList.length > 0 ? (
            <span>vs {validPriorsList.join(', ')}</span>
          ) : (
            <span>No prior year selected</span>
          )
        }
        copiedTsv={copiedTsv}
        onCopyTsv={handleCopyTsv}
        onExportCsv={handleDownloadCsv}
        onExportPdf={handleExportPdf}
      />

      {/* Collapsible Controls & Filters Bar */}
      <div className="bg-slate-50/60 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setFiltersExpanded((v) => !v)}
            aria-expanded={filtersExpanded}
            className="inline-flex items-center gap-2 text-left group cursor-pointer"
          >
            <span className="w-6 h-6 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center group-hover:bg-slate-100 dark:group-hover:bg-slate-700 transition-colors">
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Filters &amp; Comparison Options
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {focusYear}
              {validPriorsList.length > 0 ? ` vs ${validPriorsList.join(', ')}` : ''}
              {' · '}
              {flowFilter === 'expense' ? 'Expenses' : flowFilter === 'income' ? 'Income' : 'All'}
              {' · '}
              {calcBasis === 'active' ? 'Active mo' : '12 mo'}
              {!isAllCategoriesSelected
                ? ` · ${selectedFilterCategoryCount}/${totalFilterCategoryCount} categories`
                : ''}
            </span>
            <span className="text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors">
              {filtersExpanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </span>
          </button>

          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {(!isAllCategoriesSelected || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryIds(new Set(allFilterCategoryIds));
                  setSearchQuery('');
                }}
                className="px-2 py-1 rounded-lg text-[11px] font-sans font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
            <span className="hidden sm:inline">
              {topCategoriesForChart.length} top-level categories
            </span>
          </div>
        </div>

        {filtersExpanded && (
          <div className="px-3 pb-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-3 bg-white dark:bg-[#161D22]">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {priorAvailableYears.length > 0 && (
                  <div>
                    <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                      Compare with Previous Years
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {priorAvailableYears.map((y) => {
                        const isSelected = selectedPriorYears.includes(y);
                        return (
                          <button
                            key={y}
                            type="button"
                            onClick={() => togglePriorYear(y)}
                            className={`min-h-[36px] px-2.5 py-1 text-xs font-mono tabular-nums font-medium rounded-xl border transition-colors ${
                              isSelected
                                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                            }`}
                          >
                            {isSelected ? `✓ ${y}` : `+ ${y}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="comparison-calc-basis"
                    className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5"
                  >
                    Monthly Calculation
                  </label>
                  <select
                    id="comparison-calc-basis"
                    value={calcBasis}
                    onChange={(e) => setCalcBasis(e.target.value as 'active' | 'calendar')}
                    className="min-h-[36px] bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    <option value="active">
                      Active Months ({focusYear}: {summary.activeMonthsByYear.get(focusYear) ?? 1} mo)
                    </option>
                    <option value="calendar">Full Calendar Year (12 mo)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[150px] sm:min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search category…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                </div>

                <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-xl">
                  {(
                    [
                      { id: 'expense', label: 'Expenses' },
                      { id: 'income', label: 'Income' },
                      { id: 'all', label: 'All' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFlowFilter(f.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        flowFilter === f.id
                          ? 'bg-white dark:bg-[#1E272E] text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowInactive((v) => !v)}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-medium rounded-xl border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    showInactive
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                      : 'bg-white dark:bg-[#161D22] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {showInactive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>
                    {showInactive ? 'Showing Inactive' : `Hide Inactive (${totalInactiveCount})`}
                  </span>
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-1.5">
                <Filter className="w-3.5 h-3.5" />
                <span>Sort by:</span>
                {(
                  [
                    { id: 'spend', label: 'Highest Monthly Spend' },
                    { id: 'diff_desc', label: 'Highest Increase' },
                    { id: 'diff_asc', label: 'Highest Savings' },
                    { id: 'name', label: 'Category Order' },
                  ] as const
                ).map((option, idx) => (
                  <span key={option.id} className="inline-flex items-center gap-1.5">
                    {idx > 0 && <span>·</span>}
                    <button
                      type="button"
                      onClick={() => setSortBy(option.id)}
                      className={`font-medium hover:underline ${
                        sortBy === option.id ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
                      }`}
                    >
                      {option.label}
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={expandAll}
                  className="text-slate-600 dark:text-slate-400 hover:underline inline-flex items-center gap-1"
                >
                  <Layers className="w-3 h-3" />
                  Expand All
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="text-slate-600 dark:text-slate-400 hover:underline"
                >
                  Collapse All
                </button>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
              <CategoryFilterTree
                categories={categories}
                selectedCategoryIds={selectedCategoryIds}
                onChangeCategoryIds={setSelectedCategoryIds}
                includeExcluded={false}
                includeUncategorized={true}
              />
            </div>
          </div>
        )}
      </div>

      {/* 3-Column KPI Strip */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
        <button
          type="button"
          onClick={() => openFlowYearDrillDown('expense', focusYear, `${focusYear} Total Expenses`)}
          className="min-w-0 text-left bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 hover:border-blue-500/50 transition-colors"
        >
          <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Monthly Expenses ({focusYear})
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-[13px] sm:text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
            {fmt(summary.focusExpenseMonthlyAvg)}/mo
          </p>
          <p className="mt-0.5 text-[10px] sm:text-[11px] font-mono tabular-nums truncate flex items-center gap-1">
            {summary.prevExpenseMonthlyAvg !== null && summary.expenseMonthlyDiff !== null ? (
              <>
                <span
                  className={
                    summary.expenseMonthlyDiff > 0
                      ? 'text-rose-600 dark:text-rose-400 font-semibold'
                      : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  }
                >
                  {fmt(summary.expenseMonthlyDiff, true)}/mo
                </span>
                <span className="text-slate-400 text-[10px]">
                  (
                  {summary.expenseMonthlyPercent !== null
                    ? `${summary.expenseMonthlyPercent > 0 ? '+' : ''}${summary.expenseMonthlyPercent.toFixed(1)}%`
                    : ''}{' '}
                  vs {immediatePrior})
                </span>
              </>
            ) : (
              <span className="text-slate-400">
                {summary.activeMonthsByYear.get(focusYear) ?? 1} active months
              </span>
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => openFlowYearDrillDown('income', focusYear, `${focusYear} Total Income`)}
          className="min-w-0 text-left bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 hover:border-blue-500/50 transition-colors"
        >
          <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Monthly Income ({focusYear})
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-[13px] sm:text-xl font-bold text-emerald-700 dark:text-emerald-400 truncate">
            {fmt(summary.focusIncomeMonthlyAvg)}/mo
          </p>
          <p className="mt-0.5 text-[10px] sm:text-[11px] font-mono tabular-nums truncate flex items-center gap-1">
            {summary.prevIncomeMonthlyAvg !== null && summary.incomeMonthlyDiff !== null ? (
              <>
                <span
                  className={
                    summary.incomeMonthlyDiff >= 0
                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                      : 'text-rose-600 dark:text-rose-400 font-semibold'
                  }
                >
                  {fmt(summary.incomeMonthlyDiff, true)}/mo
                </span>
                <span className="text-slate-400 text-[10px]">
                  (
                  {summary.incomeMonthlyPercent !== null
                    ? `${summary.incomeMonthlyPercent > 0 ? '+' : ''}${summary.incomeMonthlyPercent.toFixed(1)}%`
                    : ''}{' '}
                  vs {immediatePrior})
                </span>
              </>
            ) : (
              <span className="text-slate-400">
                {summary.activeMonthsByYear.get(focusYear) ?? 1} active months
              </span>
            )}
          </p>
        </button>

        <div className="min-w-0 bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5">
          <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Net Monthly Cashflow
          </p>
          <p
            className={`mt-0.5 font-mono tabular-nums text-[13px] sm:text-xl font-bold truncate ${
              summary.focusNetMonthlyAvg >= 0
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {fmt(summary.focusNetMonthlyAvg, true)}/mo
          </p>
          <p className="mt-0.5 text-[10px] sm:text-[11px] font-mono tabular-nums truncate">
            {summary.prevNetMonthlyAvg !== null && summary.netMonthlyDiff !== null ? (
              <span
                className={
                  summary.netMonthlyDiff >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }
              >
                {fmt(summary.netMonthlyDiff, true)}/mo vs {immediatePrior}
              </span>
            ) : (
              <span className="text-slate-400">Net monthly savings</span>
            )}
          </p>
        </div>
      </div>

      {/* Highlights: Top Increases and Decreases vs Prior Year */}
      {immediatePrior !== null &&
        (summary.topExpenseIncreases.length > 0 || summary.topExpenseDecreases.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {summary.topExpenseIncreases.length > 0 && (
              <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 mb-2">
                  <TrendingUp className="w-4 h-4" />
                  <span>Largest Monthly Expense Increases vs {immediatePrior}</span>
                </div>
                <div className="space-y-1.5 divide-y divide-slate-100 dark:divide-slate-800/60">
                  {summary.topExpenseIncreases.slice(0, 3).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => openCellDrillDown(cat, focusYear)}
                      className="w-full pt-1.5 first:pt-0 flex items-center justify-between text-xs text-left group"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                        {cat.name}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400 shrink-0 ml-2">
                        +{fmt(cat.diffVsPrevYear ?? 0)}/mo{' '}
                        <span className="text-[11px] text-slate-400 font-normal">
                          ({fmt(cat.prevYearAvg ?? 0)} → {fmt(cat.focusYearAvg)})
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {summary.topExpenseDecreases.length > 0 && (
              <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
                  <TrendingDown className="w-4 h-4" />
                  <span>Largest Monthly Expense Savings vs {immediatePrior}</span>
                </div>
                <div className="space-y-1.5 divide-y divide-slate-100 dark:divide-slate-800/60">
                  {summary.topExpenseDecreases.slice(0, 3).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => openCellDrillDown(cat, focusYear)}
                      className="w-full pt-1.5 first:pt-0 flex items-center justify-between text-xs text-left group"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                        {cat.name}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 shrink-0 ml-2">
                        {fmt(cat.diffVsPrevYear ?? 0)}/mo{' '}
                        <span className="text-[11px] text-slate-400 font-normal">
                          ({fmt(cat.prevYearAvg ?? 0)} → {fmt(cat.focusYearAvg)})
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

      <ComparisonChartSection
        flowFilter={flowFilter}
        activeComparedYears={activeComparedYears}
        focusYear={focusYear}
        immediatePrior={immediatePrior}
        topCategoriesForChart={topCategoriesForChart}
        maxChartBar={maxChartBar}
        currency={currency}
        onSelectCategory={openCellDrillDown}
      />

      {/* Main Multi-Year Comparison Table */}
      <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
        <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              Average Monthly Amounts by Category
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Rounded to nearest dollar · Click any cell to view transactions
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono hidden sm:block">
              Focus:{' '}
              <span className="font-semibold text-blue-600 dark:text-blue-400">{focusYear}</span>
              {immediatePrior !== null && (
                <>
                  {' '}
                  · Compared with{' '}
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {immediatePrior}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto thin-scrollbar">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                <th scope="col" className="py-2.5 px-3 min-w-[180px] sm:min-w-[220px]">
                  Category
                </th>
                <th
                  scope="col"
                  className="py-2.5 px-3 text-right min-w-[95px] bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 font-mono"
                >
                  {focusYear} Avg/mo
                </th>
                {validPriorsList.map((yr) => (
                  <th key={yr} scope="col" className="py-2.5 px-3 text-right min-w-[90px] font-mono">
                    {yr} Avg/mo
                  </th>
                ))}
                {showPriorMultiYearAvg && (
                  <th
                    scope="col"
                    className="py-2.5 px-3 text-right min-w-[95px] font-mono text-slate-500"
                  >
                    Prior Yrs Avg
                  </th>
                )}
                {immediatePrior !== null && (
                  <>
                    <th scope="col" className="py-2.5 px-3 text-right min-w-[100px] font-mono">
                      Monthly Diff
                    </th>
                    <th scope="col" className="py-2.5 px-3 text-right min-w-[80px] font-mono">
                      % Change
                    </th>
                  </>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono">
              {(flowFilter === 'expense' || flowFilter === 'all') && (
                <>
                  <tr className="bg-slate-100/60 dark:bg-slate-800/40 font-sans text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <td colSpan={totalTableColumns} className="py-2 px-3">
                      EXPENSES ({displayedExpenseRows.length} categories)
                    </td>
                  </tr>

                  {displayedExpenseRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={totalTableColumns}
                        className="py-4 text-center text-xs text-slate-400 font-sans"
                      >
                        No expense categories match current filters.
                      </td>
                    </tr>
                  ) : (
                    displayedExpenseRows.map((row) => (
                      <ComparisonTableRow
                        key={row.id}
                        row={row}
                        focusYear={focusYear}
                        priorYears={validPriorsList}
                        showPriorMultiYearAvg={showPriorMultiYearAvg}
                        immediatePrior={immediatePrior}
                        currency={currency}
                        isCollapsed={collapsedParents.has(row.id)}
                        onToggleCollapse={toggleParentCollapse}
                        onDrillDown={openCellDrillDown}
                      />
                    ))
                  )}

                  <ComparisonTotalsRow
                    variant="expense"
                    label="Total Monthly Expenses"
                    focusValue={summary.focusExpenseMonthlyAvg}
                    priorYears={validPriorsList}
                    monthlyAvgByYear={summary.monthlyAvgExpensesByYear}
                    showPriorMultiYearAvg={showPriorMultiYearAvg}
                    immediatePrior={immediatePrior}
                    diff={summary.expenseMonthlyDiff}
                    percent={summary.expenseMonthlyPercent}
                    currency={currency}
                  />
                </>
              )}

              {(flowFilter === 'income' || flowFilter === 'all') && (
                <>
                  <tr className="bg-slate-100/60 dark:bg-slate-800/40 font-sans text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <td colSpan={totalTableColumns} className="py-2 px-3">
                      INCOME ({displayedIncomeRows.length} categories)
                    </td>
                  </tr>

                  {displayedIncomeRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={totalTableColumns}
                        className="py-4 text-center text-xs text-slate-400 font-sans"
                      >
                        No income categories match current filters.
                      </td>
                    </tr>
                  ) : (
                    displayedIncomeRows.map((row) => (
                      <ComparisonTableRow
                        key={row.id}
                        row={row}
                        focusYear={focusYear}
                        priorYears={validPriorsList}
                        showPriorMultiYearAvg={showPriorMultiYearAvg}
                        immediatePrior={immediatePrior}
                        currency={currency}
                        isCollapsed={collapsedParents.has(row.id)}
                        onToggleCollapse={toggleParentCollapse}
                        onDrillDown={openCellDrillDown}
                      />
                    ))
                  )}

                  <ComparisonTotalsRow
                    variant="income"
                    label="Total Monthly Income"
                    focusValue={summary.focusIncomeMonthlyAvg}
                    priorYears={validPriorsList}
                    monthlyAvgByYear={summary.monthlyAvgIncomeByYear}
                    showPriorMultiYearAvg={showPriorMultiYearAvg}
                    immediatePrior={immediatePrior}
                    diff={summary.incomeMonthlyDiff}
                    percent={summary.incomeMonthlyPercent}
                    currency={currency}
                  />
                </>
              )}

              {flowFilter === 'all' && (
                <tr className="bg-blue-50/50 dark:bg-blue-950/30 font-bold border-t-2 border-blue-300 dark:border-blue-800 text-xs">
                  <td className="py-2.5 px-3 font-sans text-blue-950 dark:text-blue-100">
                    Net Monthly Cashflow
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-bold ${
                      summary.focusNetMonthlyAvg >= 0
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {fmt(summary.focusNetMonthlyAvg, true)}
                  </td>
                  {validPriorsList.map((yr) => {
                    const net = summary.monthlyAvgNetByYear.get(yr) ?? 0;
                    return (
                      <td
                        key={yr}
                        className={`py-2.5 px-3 text-right font-bold ${
                          net >= 0
                            ? 'text-slate-800 dark:text-slate-200'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {fmt(net, true)}
                      </td>
                    );
                  })}
                  {showPriorMultiYearAvg && (
                    <td className="py-2.5 px-3 text-right text-slate-500">
                      {fmt(
                        validPriorsList.reduce(
                          (s, yr) => s + (summary.monthlyAvgNetByYear.get(yr) ?? 0),
                          0
                        ) / Math.max(1, validPriorsList.length),
                        true
                      )}
                    </td>
                  )}
                  {immediatePrior !== null && (
                    <>
                      <td
                        className={`py-2.5 px-3 text-right ${
                          (summary.netMonthlyDiff ?? 0) >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {summary.netMonthlyDiff !== null
                          ? fmt(summary.netMonthlyDiff, true)
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-400">—</td>
                    </>
                  )}
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!showInactive && totalInactiveCount > 0 && (
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Hiding {totalInactiveCount} inactive categories with $0 activity across compared
              years.
            </span>
            <button
              type="button"
              onClick={() => setShowInactive(true)}
              className="text-blue-600 dark:text-blue-400 font-medium hover:underline"
            >
              Show all categories
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
