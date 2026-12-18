import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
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
  Upload,
} from 'lucide-react';
import { Category, DrillDownContext, Transaction } from '../types/finance';
import {
  CategoryComparisonRow,
  computeCategoryMultiYearComparison,
} from '../utils/categoryComparison';
import { formatCurrency } from '../utils/defaults';
import { exportYoYComparisonPdf } from '../utils/reportPdfExport';
import { CategoryFilterTree, getFilterCategoryIds } from './CategoryFilterTree';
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
  onOpenImport,
  onGoToUncategorized,
}: CategoryAveragesComparisonViewProps) {
  const focusYear = selectedYear;

  // Prior years available for comparison (descending)
  const priorAvailableYears = useMemo(
    () => availableYears.filter((y) => y < focusYear).sort((a, b) => b - a),
    [availableYears, focusYear]
  );

  // User-selected comparison years (default to only 1 most recent prior year)
  const [selectedPriorYears, setSelectedPriorYears] = useState<number[]>(() => {
    return priorAvailableYears.slice(0, 1);
  });

  // When focusYear changes, ensure at least the most recent prior year is selected if none match
  useEffect(() => {
    setSelectedPriorYears((prev) => {
      const valid = prev.filter((y) => y < focusYear);
      if (valid.length === 0 && priorAvailableYears.length > 0) {
        return priorAvailableYears.slice(0, 1);
      }
      return valid;
    });
  }, [focusYear, priorAvailableYears]);

  // Collapsible filter panel (collapsed by default)
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  // Flow filter: 'expense' (default), 'income', 'all'
  const [flowFilter, setFlowFilter] = useState<'expense' | 'income' | 'all'>('expense');

  // By default, hide inactive categories across compared years
  const [showInactive, setShowInactive] = useState(false);

  // Calculation basis: 'active' (default) vs 'calendar' (divide by 12)
  const [calcBasis, setCalcBasis] = useState<'active' | 'calendar'>('active');

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');

  // Collapsed parents state
  const [collapsedParents, setCollapsedParents] = useState<Set<string>>(new Set());

  // Sort option
  const [sortBy, setSortBy] = useState<'spend' | 'diff_asc' | 'diff_desc' | 'name'>('spend');

  // Category filter selection (all non-excluded categories + Uncategorized selected by default)
  const allFilterCategoryIds = useMemo(
    () => getFilterCategoryIds(categories, { includeExcluded: false, includeUncategorized: true }),
    [categories]
  );

  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string>>(() => {
    return getFilterCategoryIds(categories, { includeExcluded: false, includeUncategorized: true });
  });

  // Sync category selection if categories populate after mount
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

  // Ensure selectedPriorYears stays in sync when focusYear changes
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

  // Filter and sort rows
  const processRows = (rows: CategoryComparisonRow[]) => {
    // 1. Inactive filter
    let filtered = rows;
    if (!showInactive) {
      filtered = filtered.filter((r) => r.hasActivityAnyYear);
    }

    // 2. Search query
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

    // 3. Parent collapse hiding
    filtered = filtered.filter((r) => {
      if (r.isChild && r.parentId && collapsedParents.has(r.parentId)) {
        return false;
      }
      return true;
    });

    // 4. Sort (only for flat views or within parents if sorting by metric)
    if (sortBy !== 'name') {
      // Re-order top-level parents and non-child rows according to metric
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

  // Inactive counts
  const inactiveExpenseCount = useMemo(
    () => summary.expenseRows.filter((r) => !r.hasActivityAnyYear).length,
    [summary.expenseRows]
  );
  const inactiveIncomeCount = useMemo(
    () => summary.incomeRows.filter((r) => !r.hasActivityAnyYear).length,
    [summary.incomeRows]
  );
  const totalInactiveCount = inactiveExpenseCount + inactiveIncomeCount;

  // Chart data: All top-level categories (respecting flow filter & inactive visibility)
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

  const openFlowYearDrillDown = (flow: 'income' | 'expense' | 'all', year: number, label: string) => {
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

  const validPriorsList = activeComparedYears.filter((y) => y !== focusYear);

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

  const [copiedTsv, setCopiedTsv] = useState(false);

  const buildComparisonCsvOrTsv = (sep: '\t' | ',') => {
    const esc = (val: string | number) => {
      const s = String(val);
      if (sep === ',' && (s.includes(',') || s.includes('"'))) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const header = [
      'Section',
      'Category',
      ...activeComparedYears.map((y) => `${y} Avg/Mo`),
      immediatePrior ? `Diff vs ${immediatePrior}` : 'Diff vs Prior',
      immediatePrior ? `% vs ${immediatePrior}` : '% vs Prior',
    ]
      .map(esc)
      .join(sep);
    const lines = [header];

    const pushRow = (section: string, r: CategoryComparisonRow) => {
      const label = r.isChild ? `  ${r.name}` : r.name;
      const yearVals = activeComparedYears.map((y) =>
        (r.byYear.get(y)?.monthlyAvg ?? 0).toFixed(2)
      );
      const diff = r.diffVsPrevYear !== null ? r.diffVsPrevYear.toFixed(2) : '';
      const pct =
        r.percentChangeVsPrevYear !== null
          ? `${r.percentChangeVsPrevYear.toFixed(1)}%`
          : '';
      lines.push([section, label, ...yearVals, diff, pct].map(esc).join(sep));
    };

    if (flowFilter !== 'income') {
      for (const r of displayedExpenseRows) pushRow('Expense', r);
    }
    if (flowFilter !== 'expense') {
      for (const r of displayedIncomeRows) pushRow('Income', r);
    }
    return lines.join('\n');
  };

  const handleCopyTsv = async () => {
    try {
      await navigator.clipboard.writeText(buildComparisonCsvOrTsv('\t'));
      setCopiedTsv(true);
      setTimeout(() => setCopiedTsv(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCsv = () => {
    const blob = new Blob([buildComparisonCsvOrTsv(',')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yoy-comparison-${focusYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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

      {/* Collapsible Controls & Filters Bar (collapsed by default) */}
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
            <span className="hidden sm:inline">{topCategoriesForChart.length} top-level categories</span>
          </div>
        </div>

        {filtersExpanded && (
          <div className="px-3 pb-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-3 bg-white dark:bg-[#161D22]">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {/* Compare with prior years toggles */}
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

              {/* Quick Filters */}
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
                  <span>{showInactive ? 'Showing Inactive' : `Hide Inactive (${totalInactiveCount})`}</span>
                </button>
              </div>
            </div>

            {/* Sorting and Hierarchy Tools */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-1.5">
                <Filter className="w-3.5 h-3.5" />
                <span>Sort by:</span>
                <button
                  type="button"
                  onClick={() => setSortBy('spend')}
                  className={`font-medium hover:underline ${
                    sortBy === 'spend' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
                  }`}
                >
                  Highest Monthly Spend
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setSortBy('diff_desc')}
                  className={`font-medium hover:underline ${
                    sortBy === 'diff_desc' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
                  }`}
                >
                  Highest Increase
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setSortBy('diff_asc')}
                  className={`font-medium hover:underline ${
                    sortBy === 'diff_asc' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
                  }`}
                >
                  Highest Savings
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setSortBy('name')}
                  className={`font-medium hover:underline ${
                    sortBy === 'name' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
                  }`}
                >
                  Category Order
                </button>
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

            {/* Category Tree Filter Section */}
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

      {/* 3-Column KPI Strip (1 Row on mobile, matching user preference) */}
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
                  ({summary.expenseMonthlyPercent !== null ? `${summary.expenseMonthlyPercent > 0 ? '+' : ''}${summary.expenseMonthlyPercent.toFixed(1)}%` : ''} vs {immediatePrior})
                </span>
              </>
            ) : (
              <span className="text-slate-400">{summary.activeMonthsByYear.get(focusYear) ?? 1} active months</span>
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
                  ({summary.incomeMonthlyPercent !== null ? `${summary.incomeMonthlyPercent > 0 ? '+' : ''}${summary.incomeMonthlyPercent.toFixed(1)}%` : ''} vs {immediatePrior})
                </span>
              </>
            ) : (
              <span className="text-slate-400">{summary.activeMonthsByYear.get(focusYear) ?? 1} active months</span>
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
      {immediatePrior !== null && (summary.topExpenseIncreases.length > 0 || summary.topExpenseDecreases.length > 0) && (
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

      {/* Visual Chart: All Top-Level Categories Compared Side-by-Side */}
      {topCategoriesForChart.length > 0 && (
        <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                Top Categories: Monthly {flowFilter === 'income' ? 'Income' : flowFilter === 'all' ? 'Cashflow' : 'Spending'} Comparison
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                All top-level categories across compared years · Current year highlighted in blue (click category to inspect)
              </p>
            </div>
            {/* Year Legend */}
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400 font-mono">
              {activeComparedYears.map((yr, idx) => {
                const isFocus = yr === focusYear;
                return (
                  <span key={yr} className="inline-flex items-center gap-1.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-xs ${
                        isFocus
                          ? 'bg-blue-600 dark:bg-blue-500 ring-1 ring-blue-600/30'
                          : idx === 1
                          ? 'bg-slate-400/85 dark:bg-slate-500/85'
                          : idx === 2
                          ? 'bg-slate-300 dark:bg-slate-600'
                          : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                    <span className={isFocus ? 'font-bold text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}>
                      {yr}{isFocus ? ' (Current)' : ''}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            {topCategoriesForChart.map((cat) => {
              return (
                <div key={cat.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => openCellDrillDown(cat, focusYear)}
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

                  {/* Multi-bar group */}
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
                                  className={`h-full rounded-full transition-all duration-200 ${
                                    isFocus
                                      ? 'bg-blue-600 dark:bg-blue-500'
                                      : idx === 1
                                      ? 'bg-slate-400/85 dark:bg-slate-500/85'
                                      : idx === 2
                                      ? 'bg-slate-300 dark:bg-slate-600'
                                      : 'bg-slate-200 dark:bg-slate-700'
                                  }`}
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
              );
            })}
          </div>
        </div>
      )}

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
              Focus: <span className="font-semibold text-blue-600 dark:text-blue-400">{focusYear}</span>
              {immediatePrior !== null && (
                <> · Compared with <span className="font-medium text-slate-700 dark:text-slate-300">{immediatePrior}</span></>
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

                {/* Focus Year Column */}
                <th
                  scope="col"
                  className="py-2.5 px-3 text-right min-w-[95px] bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 font-mono"
                >
                  {focusYear} Avg/mo
                </th>

                {/* Prior Years Columns */}
                {activeComparedYears
                  .filter((y) => y !== focusYear)
                  .map((yr) => (
                    <th key={yr} scope="col" className="py-2.5 px-3 text-right min-w-[90px] font-mono">
                      {yr} Avg/mo
                    </th>
                  ))}

                {/* Prior Years Multi-year Average */}
                {activeComparedYears.length > 2 && (
                  <th scope="col" className="py-2.5 px-3 text-right min-w-[95px] font-mono text-slate-500">
                    Prior Yrs Avg
                  </th>
                )}

                {/* Difference vs Immediate Prior Year */}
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
              {/* Expense Section Header */}
              {(flowFilter === 'expense' || flowFilter === 'all') && (
                <>
                  <tr className="bg-slate-100/60 dark:bg-slate-800/40 font-sans text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <td colSpan={2 + (activeComparedYears.length - 1) + (activeComparedYears.length > 2 ? 1 : 0) + (immediatePrior ? 2 : 0)} className="py-2 px-3">
                      EXPENSES ({displayedExpenseRows.length} categories)
                    </td>
                  </tr>

                  {displayedExpenseRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-4 text-center text-xs text-slate-400 font-sans"
                      >
                        No expense categories match current filters.
                      </td>
                    </tr>
                  ) : (
                    displayedExpenseRows.map((row) => renderRow(row))
                  )}

                  {/* Expense Totals Row */}
                  <tr className="bg-slate-50 dark:bg-slate-900/40 font-semibold border-t-2 border-slate-200 dark:border-slate-700">
                    <td className="py-2.5 px-3 font-sans text-slate-900 dark:text-slate-100">
                      Total Monthly Expenses
                    </td>
                    <td className="py-2.5 px-3 text-right bg-blue-50/70 dark:bg-blue-950/40 text-slate-900 dark:text-slate-100">
                      {fmt(summary.focusExpenseMonthlyAvg)}
                    </td>
                    {activeComparedYears
                      .filter((y) => y !== focusYear)
                      .map((yr) => (
                        <td key={yr} className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300">
                          {fmt(summary.monthlyAvgExpensesByYear.get(yr) ?? 0)}
                        </td>
                      ))}
                    {activeComparedYears.length > 2 && (
                      <td className="py-2.5 px-3 text-right text-slate-500">
                        {fmt(
                          activeComparedYears
                            .filter((y) => y !== focusYear)
                            .reduce((s, yr) => s + (summary.monthlyAvgExpensesByYear.get(yr) ?? 0), 0) /
                            Math.max(1, activeComparedYears.length - 1)
                        )}
                      </td>
                    )}
                    {immediatePrior !== null && (
                      <>
                        <td
                          className={`py-2.5 px-3 text-right ${
                            (summary.expenseMonthlyDiff ?? 0) > 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {summary.expenseMonthlyDiff !== null ? fmt(summary.expenseMonthlyDiff, true) : '—'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right ${
                            (summary.expenseMonthlyPercent ?? 0) > 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {summary.expenseMonthlyPercent !== null
                            ? `${summary.expenseMonthlyPercent > 0 ? '+' : ''}${summary.expenseMonthlyPercent.toFixed(1)}%`
                            : '—'}
                        </td>
                      </>
                    )}
                  </tr>
                </>
              )}

              {/* Income Section Header */}
              {(flowFilter === 'income' || flowFilter === 'all') && (
                <>
                  <tr className="bg-slate-100/60 dark:bg-slate-800/40 font-sans text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <td colSpan={2 + (activeComparedYears.length - 1) + (activeComparedYears.length > 2 ? 1 : 0) + (immediatePrior ? 2 : 0)} className="py-2 px-3">
                      INCOME ({displayedIncomeRows.length} categories)
                    </td>
                  </tr>

                  {displayedIncomeRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-4 text-center text-xs text-slate-400 font-sans"
                      >
                        No income categories match current filters.
                      </td>
                    </tr>
                  ) : (
                    displayedIncomeRows.map((row) => renderRow(row))
                  )}

                  {/* Income Totals Row */}
                  <tr className="bg-slate-50 dark:bg-slate-900/40 font-semibold border-t-2 border-slate-200 dark:border-slate-700">
                    <td className="py-2.5 px-3 font-sans text-slate-900 dark:text-slate-100">
                      Total Monthly Income
                    </td>
                    <td className="py-2.5 px-3 text-right bg-blue-50/70 dark:bg-blue-950/40 text-emerald-700 dark:text-emerald-400">
                      {fmt(summary.focusIncomeMonthlyAvg)}
                    </td>
                    {activeComparedYears
                      .filter((y) => y !== focusYear)
                      .map((yr) => (
                        <td key={yr} className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400">
                          {fmt(summary.monthlyAvgIncomeByYear.get(yr) ?? 0)}
                        </td>
                      ))}
                    {activeComparedYears.length > 2 && (
                      <td className="py-2.5 px-3 text-right text-emerald-700/80">
                        {fmt(
                          activeComparedYears
                            .filter((y) => y !== focusYear)
                            .reduce((s, yr) => s + (summary.monthlyAvgIncomeByYear.get(yr) ?? 0), 0) /
                            Math.max(1, activeComparedYears.length - 1)
                        )}
                      </td>
                    )}
                    {immediatePrior !== null && (
                      <>
                        <td
                          className={`py-2.5 px-3 text-right ${
                            (summary.incomeMonthlyDiff ?? 0) >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {summary.incomeMonthlyDiff !== null ? fmt(summary.incomeMonthlyDiff, true) : '—'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right ${
                            (summary.incomeMonthlyPercent ?? 0) >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {summary.incomeMonthlyPercent !== null
                            ? `${summary.incomeMonthlyPercent > 0 ? '+' : ''}${summary.incomeMonthlyPercent.toFixed(1)}%`
                            : '—'}
                        </td>
                      </>
                    )}
                  </tr>
                </>
              )}

              {/* Net Cashflow Summary Row */}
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
                  {activeComparedYears
                    .filter((y) => y !== focusYear)
                    .map((yr) => {
                      const net = summary.monthlyAvgNetByYear.get(yr) ?? 0;
                      return (
                        <td
                          key={yr}
                          className={`py-2.5 px-3 text-right font-bold ${
                            net >= 0 ? 'text-slate-800 dark:text-slate-200' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {fmt(net, true)}
                        </td>
                      );
                    })}
                  {activeComparedYears.length > 2 && (
                    <td className="py-2.5 px-3 text-right text-slate-500">
                      {fmt(
                        activeComparedYears
                          .filter((y) => y !== focusYear)
                          .reduce((s, yr) => s + (summary.monthlyAvgNetByYear.get(yr) ?? 0), 0) /
                          Math.max(1, activeComparedYears.length - 1),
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
                        {summary.netMonthlyDiff !== null ? fmt(summary.netMonthlyDiff, true) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-400">—</td>
                    </>
                  )}
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Inactive Category Count Footer */}
        {!showInactive && totalInactiveCount > 0 && (
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Hiding {totalInactiveCount} inactive categories with $0 activity across compared years.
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

  function renderRow(row: CategoryComparisonRow) {
    const isParent = row.isParent;
    const isChild = row.isChild;
    const isCollapsed = collapsedParents.has(row.id);

    // Color logic for difference:
    // If expense: higher spend is rose (+), lower spend is emerald (-)
    // If income: higher income is emerald (+), lower income is rose (-)
    const isExpense = row.flow === 'expense';
    const diff = row.diffVsPrevYear;
    const pct = row.percentChangeVsPrevYear;

    let diffColor = 'text-slate-400';
    if (diff !== null && Math.abs(diff) > 0.4) {
      if (isExpense) {
        diffColor = diff > 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-emerald-700 dark:text-emerald-400 font-semibold';
      } else {
        diffColor = diff > 0 ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-rose-600 dark:text-rose-400 font-semibold';
      }
    }

    return (
      <tr
        key={row.id}
        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
          isParent ? 'font-semibold bg-slate-50/40 dark:bg-slate-900/20' : ''
        } ${isChild ? 'text-slate-600 dark:text-slate-300' : 'text-slate-900 dark:text-slate-100'}`}
      >
        {/* Category Name Column with collapse toggle and indentation */}
        <td className="py-2 px-3 font-sans">
          <div className="flex items-center gap-1.5 min-w-0">
            {isChild && <span className="w-3.5 inline-block text-slate-300 dark:text-slate-700">└</span>}
            {isParent ? (
              <button
                type="button"
                onClick={() => toggleParentCollapse(row.id)}
                className="p-0.5 -ml-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded shrink-0"
                aria-label={isCollapsed ? `Expand ${row.name}` : `Collapse ${row.name}`}
              >
                {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => openCellDrillDown(row, focusYear)}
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

        {/* Focus Year Column */}
        <td className="py-2 px-3 text-right bg-blue-50/50 dark:bg-blue-950/30">
          <button
            type="button"
            onClick={() => openCellDrillDown(row, focusYear)}
            className="hover:underline hover:text-blue-600 dark:hover:text-blue-400 font-semibold"
          >
            {fmt(row.focusYearAvg)}
          </button>
        </td>

        {/* Prior Years Columns */}
        {activeComparedYears
          .filter((y) => y !== focusYear)
          .map((yr) => {
            const stat = row.byYear.get(yr);
            const avg = stat?.monthlyAvg ?? 0;
            return (
              <td key={yr} className="py-2 px-3 text-right">
                <button
                  type="button"
                  disabled={!stat || stat.txCount === 0}
                  onClick={() => openCellDrillDown(row, yr)}
                  className="hover:underline disabled:opacity-40 disabled:hover:no-underline"
                >
                  {fmt(avg)}
                </button>
              </td>
            );
          })}

        {/* Prior Years Average Column (if >1 prior year) */}
        {activeComparedYears.length > 2 && (
          <td className="py-2 px-3 text-right text-slate-500 font-medium">
            {row.priorYearsAvg !== null ? fmt(row.priorYearsAvg) : '—'}
          </td>
        )}

        {/* Diff vs Immediate Prior Year */}
        {immediatePrior !== null && (
          <>
            <td className={`py-2 px-3 text-right ${diffColor}`}>
              {diff !== null && Math.abs(diff) > 0.4 ? (
                <span className="inline-flex items-center gap-0.5 justify-end">
                  {diff > 0 ? <ArrowUpRight className="w-3 h-3 shrink-0" /> : <ArrowDownRight className="w-3 h-3 shrink-0" />}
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
}
