import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  GitCompare,
  Landmark,
  Table2,
  Upload,
} from 'lucide-react';
import { exportOverviewPdf } from '../utils/reportPdfExport';
import {
  AccountType,
  Category,
  DrillDownContext,
  FlowType,
  Transaction,
} from '../types/finance';
import { computeAnnualCashflow, MatrixRow } from '../utils/cashflowMatrix';
import {
  buildCategoryDisplayNameMap,
  formatCurrency,
  FULL_MONTH_NAMES,
  MONTH_NAMES,
} from '../utils/defaults';
import { AccountSummaryView } from './AccountSummaryView';
import { CashflowMatrixView } from './CashflowMatrixView';
import { CategoryAveragesComparisonView } from './CategoryAveragesComparisonView';
import { CategoryMonthlyStackedBarChart } from './CategoryMonthlyStackedBarChart';
import { CategoryPieChart } from './CategoryPieChart';
import {
  AnnualOverviewFilterButtons,
  UNCATEGORIZED_FILTER_ID,
} from './AnnualOverviewFilterButtons';
import { ReportActionsBar } from './ReportActionsBar';

export type ReportSubTab =
  | 'overview'
  | 'category-month'
  | 'account-month'
  | 'comparison';

interface AnnualReportViewProps {
  yearTransactions: Transaction[];
  transactionsByYear: Map<number, Transaction[]>;
  allAccounts: string[];
  closedAccounts?: string[];
  accountTypes?: Record<string, AccountType>;
  hasTransactions: boolean;
  availableYears: number[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  categories: Category[];
  currency: string;
  onDrillDown: (context: DrillDownContext) => void;
  onOpenImport: () => void;
  onGoToUncategorized: () => void;
  onEditTransaction?: (tx: Transaction) => void;
  reportSubTab?: ReportSubTab;
  onSelectReportSubTab?: (tab: ReportSubTab) => void;
}

export function AnnualReportView({
  yearTransactions,
  transactionsByYear,
  allAccounts,
  closedAccounts = [],
  accountTypes = {},
  hasTransactions,
  availableYears,
  selectedYear,
  onSelectYear,
  categories,
  currency,
  onDrillDown,
  onOpenImport,
  onGoToUncategorized,
  onEditTransaction,
  reportSubTab,
  onSelectReportSubTab,
}: AnnualReportViewProps) {
  const [internalSubTab, setInternalSubTab] = useState<ReportSubTab>('overview');
  const currentSubTab = reportSubTab ?? internalSubTab;
  const setSubTab = onSelectReportSubTab ?? setInternalSubTab;

  const activeYear = selectedYear;

  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string>>(() => {
    const ids = new Set<string>(categories.map((c) => c.id));
    ids.add(UNCATEGORIZED_FILTER_ID);
    return ids;
  });
  const [selectedMonths, setSelectedMonths] = useState<Set<number>>(
    () => new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  );
  const [minAmountInput, setMinAmountInput] = useState<string>('500');
  const [includeExcludedLarge, setIncludeExcludedLarge] = useState(false);

  // Sync category selection on initial load or if categories prop updates from empty
  useEffect(() => {
    setSelectedCategoryIds((prev) => {
      if (prev.size === 0 && categories.length > 0) {
        const next = new Set<string>(categories.map((c) => c.id));
        next.add(UNCATEGORIZED_FILTER_ID);
        return next;
      }
      return prev;
    });
  }, [categories]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const categoryDisplayNames = useMemo(
    () => buildCategoryDisplayNameMap(categories),
    [categories]
  );

  const hasExcludedInFilter = useMemo(() => {
    for (const id of selectedCategoryIds) {
      if (id === UNCATEGORIZED_FILTER_ID) continue;
      if (categoryMap.get(id)?.type === 'excluded') return true;
    }
    return false;
  }, [selectedCategoryIds, categoryMap]);

  const isAllCategoriesSelected = useMemo(
    () => selectedCategoryIds.size >= categories.length + 1,
    [selectedCategoryIds, categories.length]
  );

  const isAllMonthsSelected = selectedMonths.size === 12;

  const categoryFilteredTransactions = useMemo(() => {
    if (isAllCategoriesSelected) return yearTransactions;
    if (selectedCategoryIds.size === 0) return [];
    return yearTransactions.filter((tx) => {
      if (!tx.categoryId) {
        return selectedCategoryIds.has(UNCATEGORIZED_FILTER_ID);
      }
      return selectedCategoryIds.has(tx.categoryId);
    });
  }, [yearTransactions, isAllCategoriesSelected, selectedCategoryIds]);

  const overviewTransactions = useMemo(() => {
    if (isAllMonthsSelected) return categoryFilteredTransactions;
    if (selectedMonths.size === 0) return [];
    return categoryFilteredTransactions.filter((tx) => {
      const m = Number(tx.date.slice(5, 7)) - 1;
      return selectedMonths.has(m);
    });
  }, [categoryFilteredTransactions, isAllMonthsSelected, selectedMonths]);

  // 12-month series (respects Category multi-filter; keeps full year visible for monthly charts)
  const {
    incomeRows: yearCatIncomeRows,
    expenseRows: yearCatExpenseRows,
    incomeMonthTotals,
    expenseMonthTotals,
    netMonthTotals,
  } = useMemo(
    () => computeAnnualCashflow(categoryFilteredTransactions, categories),
    [categoryFilteredTransactions, categories]
  );

  const overviewUncategorizedCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < overviewTransactions.length; i += 1) {
      if (!overviewTransactions[i].categoryId) count += 1;
    }
    return count;
  }, [overviewTransactions]);

  // Period-filtered summary (respects both Category & Month multi-filters for KPIs & Pie Charts)
  const {
    totalIncome,
    totalExpenses,
    netCashflow,
    activeMonthCount,
    topIncomeCategories,
    topExpenseCategories,
  } = useMemo(
    () => computeAnnualCashflow(overviewTransactions, categories),
    [overviewTransactions, categories]
  );

  const selectedMonthsArray = useMemo(
    () => Array.from(selectedMonths).sort((a, b) => a - b),
    [selectedMonths]
  );

  const effectiveActiveMonthCount =
    selectedMonthsArray.length > 0 ? selectedMonthsArray.length : activeMonthCount;

  const minLargeThreshold = useMemo(() => {
    const trimmed = minAmountInput.trim();
    if (!trimmed) return 0;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }, [minAmountInput]);

  const { topIncomeTransactions, topExpenseTransactions } = useMemo(() => {
    const inc: Transaction[] = [];
    const exp: Transaction[] = [];
    const allowExcluded = includeExcludedLarge;

    for (let i = 0; i < overviewTransactions.length; i += 1) {
      const tx = overviewTransactions[i];
      const absAmt = Math.abs(tx.amount);
      if (minLargeThreshold > 0 ? absAmt <= minLargeThreshold : absAmt <= 0) continue;

      const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
      if (!allowExcluded && cat?.type === 'excluded') continue;

      if (tx.amount > 0 && (!cat || cat.type === 'income' || cat.type === 'excluded')) {
        inc.push(tx);
      } else if (tx.amount < 0 && (!cat || cat.type === 'expense' || cat.type === 'excluded')) {
        exp.push(tx);
      }
    }

    const byLargest = (a: Transaction, b: Transaction) =>
      Math.abs(b.amount) - Math.abs(a.amount) || b.date.localeCompare(a.date);

    inc.sort(byLargest);
    exp.sort(byLargest);

    return {
      topIncomeTransactions: inc,
      topExpenseTransactions: exp,
    };
  }, [
    overviewTransactions,
    categoryMap,
    includeExcludedLarge,
    minLargeThreshold,
  ]);

  const savingsRate =
    totalIncome > 0 ? ((netCashflow / totalIncome) * 100).toFixed(1) : '0.0';

  const fmt = (amount: number, showPlus = false) =>
    formatCurrency(amount, currency, { wholeDollars: true, showPlus });

  const currencySymbol = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';

  const activePeriodLabel = useMemo(() => {
    if (selectedMonthsArray.length === 0 || selectedMonthsArray.length === 12) {
      return `${activeYear}`;
    }
    if (selectedMonthsArray.length === 1) {
      return `${FULL_MONTH_NAMES[selectedMonthsArray[0]]} ${activeYear}`;
    }
    if (selectedMonthsArray.length <= 3) {
      return `${selectedMonthsArray.map((m) => MONTH_NAMES[m]).join(', ')} ${activeYear}`;
    }
    return `${selectedMonthsArray.length} months in ${activeYear}`;
  }, [selectedMonthsArray, activeYear]);

  const openCellDrillDown = (row: MatrixRow, monthIdx: number | null) => {
    const useSingleMonth = monthIdx !== null ? monthIdx : selectedMonthsArray.length === 1 ? selectedMonthsArray[0] : null;
    const useMultiMonths = monthIdx === null && selectedMonthsArray.length > 1 ? selectedMonthsArray : undefined;
    const periodLabel =
      monthIdx !== null
        ? `${FULL_MONTH_NAMES[monthIdx]} ${activeYear}`
        : activePeriodLabel;
    onDrillDown({
      title: row.name,
      subtitle: periodLabel,
      year: activeYear,
      month: useSingleMonth,
      months: useMultiMonths,
      categoryId: row.isUncategorized ? 'uncategorized' : row.id,
      includeChildren: row.isParent,
      flowType: row.isUncategorized ? row.flow : 'all',
    });
  };

  const openMonthFlowDrillDown = (
    flow: FlowType | 'all',
    monthIdx: number | null,
    label: string
  ) => {
    const useSingleMonth = monthIdx !== null ? monthIdx : selectedMonthsArray.length === 1 ? selectedMonthsArray[0] : null;
    const useMultiMonths = monthIdx === null && selectedMonthsArray.length > 1 ? selectedMonthsArray : undefined;
    const periodLabel =
      monthIdx !== null
        ? `${FULL_MONTH_NAMES[monthIdx]} ${activeYear}`
        : activePeriodLabel;

    const multiCatIds =
      selectedCategoryIds.size > 0
        ? Array.from(selectedCategoryIds).map((id) =>
            id === UNCATEGORIZED_FILTER_ID ? 'uncategorized' : id
          )
        : undefined;

    onDrillDown({
      title: label,
      subtitle: periodLabel,
      year: activeYear,
      month: useSingleMonth,
      months: useMultiMonths,
      categoryIds: multiCatIds,
      includeChildren: Boolean(multiCatIds && multiCatIds.length > 0),
      flowType: flow,
    });
  };

  const [copiedTsv, setCopiedTsv] = useState(false);

  const buildOverviewCsvOrTsv = (sep: '\t' | ',') => {
    const esc = (val: string | number) => {
      const s = String(val);
      if (sep === ',' && (s.includes(',') || s.includes('"'))) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const row = (cells: (string | number)[]) => cells.map(esc).join(sep);
    const lines: string[] = [
      row(['Section', 'Label', 'Amount', 'Details']),
      row(['Summary', 'Period', activePeriodLabel, `${effectiveActiveMonthCount} active mo`]),
      row(['Summary', 'Total Income', totalIncome.toFixed(2), `${(totalIncome / effectiveActiveMonthCount).toFixed(2)} / mo avg`]),
      row(['Summary', 'Total Expenses', totalExpenses.toFixed(2), `${(totalExpenses / effectiveActiveMonthCount).toFixed(2)} / mo avg`]),
      row(['Summary', 'Net Cashflow', netCashflow.toFixed(2), `${savingsRate}% savings rate`]),
      '',
      row(['Monthly Totals', 'Month', 'Income', 'Expenses', 'Net']),
      ...MONTH_NAMES.map((m, idx) =>
        row([
          'Monthly Totals',
          m,
          incomeMonthTotals[idx].toFixed(2),
          expenseMonthTotals[idx].toFixed(2),
          netMonthTotals[idx].toFixed(2),
        ])
      ),
      row([
        'Monthly Totals',
        'Total',
        totalIncome.toFixed(2),
        totalExpenses.toFixed(2),
        netCashflow.toFixed(2),
      ]),
      '',
      row(['Income by Category', 'Category', 'Amount', 'Monthly Avg']),
      ...topIncomeCategories.map((r) =>
        row([
          'Income by Category',
          r.name,
          r.yearTotal.toFixed(2),
          (r.yearTotal / effectiveActiveMonthCount).toFixed(2),
        ])
      ),
      '',
      row(['Expenses by Category', 'Category', 'Amount', 'Monthly Avg']),
      ...topExpenseCategories.map((r) =>
        row([
          'Expenses by Category',
          r.name,
          r.yearTotal.toFixed(2),
          (r.yearTotal / effectiveActiveMonthCount).toFixed(2),
        ])
      ),
    ];
    return lines.join('\n');
  };

  const handleCopyTsv = async () => {
    try {
      await navigator.clipboard.writeText(buildOverviewCsvOrTsv('\t'));
      setCopiedTsv(true);
      setTimeout(() => setCopiedTsv(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCsv = () => {
    const blob = new Blob([buildOverviewCsvOrTsv(',')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `overview-report-${activeYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    const selectedCategoryNames = Array.from(selectedCategoryIds).map((id) =>
      id === UNCATEGORIZED_FILTER_ID
        ? 'Uncategorized'
        : categoryDisplayNames.get(id) ?? categoryMap.get(id)?.name ?? id
    );

    exportOverviewPdf({
      year: activeYear,
      currency,
      totalIncome,
      totalExpenses,
      netCashflow,
      activeMonthCount: effectiveActiveMonthCount,
      selectedMonths,
      selectedCategoryIds,
      totalCategoryCount: categories.length + 1,
      selectedCategoryNames,
      incomeMonthTotals,
      expenseMonthTotals,
      netMonthTotals,
      topIncomeCategories: topIncomeCategories.map((r) => ({ name: r.name, total: r.yearTotal })),
      topExpenseCategories: topExpenseCategories.map((r) => ({ name: r.name, total: r.yearTotal })),
      largestIncomeTxs: topIncomeTransactions,
      largestExpenseTxs: topExpenseTransactions,
      minAmount: minLargeThreshold,
      includeExcludedLarge,
      categoryNameMap: categoryDisplayNames,
    });
  };

  if (!hasTransactions) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-50 tracking-tight">
            Annual Cashflow Report
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Monthly income, expenses, and spending breakdown
          </p>
        </div>
        <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-4">
          <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100">
            Import your statements to build your annual report
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Once you import WealthSimple CSV or bank QFX files, your monthly category totals, charts, and drill-down breakdowns appear here automatically.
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
      {/* Page Header */}
      <div>
        <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50 tracking-tight">
          Reports
        </h1>
      </div>

      {/* Prominent Report Selector */}
      <nav
        aria-label="Select report view"
        className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-1 sm:p-1.5 grid grid-cols-2 lg:grid-cols-4 gap-1 sm:gap-1.5 shadow-2xs"
      >
        {(
          [
            {
              id: 'overview' as const,
              label: 'Overview',
              hint: 'KPIs & monthly totals',
              icon: BarChart3,
            },
            {
              id: 'category-month' as const,
              label: 'Category Cashflow',
              hint: 'Matrix & monthly bars',
              icon: Table2,
            },
            {
              id: 'account-month' as const,
              label: 'Account Cashflow',
              hint: 'Types, Cr/Dr & charts',
              icon: Landmark,
            },
            {
              id: 'comparison' as const,
              label: 'YoY Comparison',
              hint: 'Multi-year averages',
              icon: GitCompare,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = currentSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[38px] sm:min-h-[46px] px-2 sm:px-2.5 py-1.5 rounded-lg text-left flex items-center gap-1.5 sm:gap-2.5 transition-all cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
              }`}
            >
              <span
                className={`w-6 h-6 sm:w-7 sm:h-7 rounded-md sm:rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-xs sm:text-[13px] font-semibold leading-tight truncate">
                  {tab.label}
                </span>
                <span
                  className={`hidden sm:block text-[11px] leading-tight mt-0.5 truncate ${
                    isActive
                      ? 'text-blue-100'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.hint}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="pt-0.5 border-t border-slate-200/70 dark:border-slate-800/70" />

      {/* Active Report Name & Description */}
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
        <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-50 tracking-tight">
          {currentSubTab === 'overview'
            ? 'Overview'
            : currentSubTab === 'category-month'
            ? 'Category Cashflow'
            : currentSubTab === 'account-month'
            ? 'Account Cashflow'
            : 'YoY Comparison'}
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {currentSubTab === 'overview'
            ? `Overview, KPIs & largest transactions in ${activeYear}`
            : currentSubTab === 'category-month'
            ? `Category cashflow across months in ${activeYear}`
            : currentSubTab === 'account-month'
            ? `Account cashflow across months in ${activeYear}`
            : `Year-over-year monthly category averages for ${activeYear}`}
        </span>
      </div>

      {currentSubTab === 'category-month' && (
        <CashflowMatrixView
          yearTransactions={yearTransactions}
          hasTransactions={hasTransactions}
          availableYears={availableYears}
          selectedYear={activeYear}
          onSelectYear={onSelectYear}
          categories={categories}
          currency={currency}
          onDrillDown={onDrillDown}
          onOpenImport={onOpenImport}
          onGoToUncategorized={onGoToUncategorized}
          hideTitle={true}
        />
      )}

      {currentSubTab === 'account-month' && (
        <AccountSummaryView
          yearTransactions={yearTransactions}
          allAccounts={allAccounts}
          closedAccounts={closedAccounts}
          accountTypes={accountTypes}
          categories={categories}
          hasTransactions={hasTransactions}
          availableYears={availableYears}
          selectedYear={activeYear}
          onSelectYear={onSelectYear}
          currency={currency}
          onDrillDown={onDrillDown}
          onOpenImport={onOpenImport}
          onGoToUncategorized={onGoToUncategorized}
          hideTitle={true}
        />
      )}

      {currentSubTab === 'comparison' && (
        <CategoryAveragesComparisonView
          transactionsByYear={transactionsByYear}
          availableYears={availableYears}
          selectedYear={activeYear}
          onSelectYear={onSelectYear}
          categories={categories}
          currency={currency}
          onDrillDown={onDrillDown}
          onOpenImport={onOpenImport}
          onGoToUncategorized={onGoToUncategorized}
        />
      )}

      {currentSubTab === 'overview' && (
        <>
          <ReportActionsBar
            year={activeYear}
            availableYears={availableYears}
            onSelectYear={onSelectYear}
            yearAriaLabel="Select overview report year"
            transactionCount={overviewTransactions.length}
            uncategorizedCount={overviewUncategorizedCount}
            onGoToUncategorized={onGoToUncategorized}
            summary={
              selectedMonths.size < 12 ? (
                <span>{activePeriodLabel}</span>
              ) : undefined
            }
            copiedTsv={copiedTsv}
            onCopyTsv={handleCopyTsv}
            onExportCsv={handleDownloadCsv}
            onExportPdf={handleExportPdf}
          />

          {/* Overview Filter Buttons (Months and Categories with All Selected by Default) */}
          <AnnualOverviewFilterButtons
            categories={categories}
            selectedCategoryIds={selectedCategoryIds}
            onChangeCategoryIds={setSelectedCategoryIds}
            selectedMonths={selectedMonths}
            onChangeMonths={setSelectedMonths}
            transactionCount={overviewTransactions.length}
            hasExcludedInFilter={hasExcludedInFilter}
          />

          {/* 3-Column KPI Strip */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={() => openMonthFlowDrillDown('income', null, `${activePeriodLabel} Income`)}
              className="min-w-0 text-left bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 hover:border-blue-500/50 transition-colors"
            >
              <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                Total Income
              </p>
              <p className="mt-0.5 font-mono tabular-nums text-[13px] sm:text-xl font-bold text-emerald-700 dark:text-emerald-400 truncate">
                {fmt(totalIncome)}
              </p>
              <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400 font-mono tabular-nums truncate">
                {selectedMonthsArray.length === 1
                  ? FULL_MONTH_NAMES[selectedMonthsArray[0]]
                  : `${fmt(totalIncome / effectiveActiveMonthCount)} / mo avg`}
              </p>
            </button>

            <button
              type="button"
              onClick={() => openMonthFlowDrillDown('expense', null, `${activePeriodLabel} Expenses`)}
              className="min-w-0 text-left bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 hover:border-blue-500/50 transition-colors"
            >
              <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                Total Expenses
              </p>
              <p className="mt-0.5 font-mono tabular-nums text-[13px] sm:text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                {fmt(totalExpenses)}
              </p>
              <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400 font-mono tabular-nums truncate">
                {selectedMonthsArray.length === 1
                  ? FULL_MONTH_NAMES[selectedMonthsArray[0]]
                  : `${fmt(totalExpenses / effectiveActiveMonthCount)} / mo avg`}
              </p>
            </button>

            <div className="min-w-0 bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5">
              <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                Net Cashflow
              </p>
              <p
                className={`mt-0.5 font-mono tabular-nums text-[13px] sm:text-xl font-bold truncate ${
                  netCashflow >= 0
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {fmt(netCashflow, true)}
              </p>
              <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400 font-mono tabular-nums truncate">
                {savingsRate}% net savings rate
              </p>
            </div>
          </div>

          {/* Income & Expense Top-Level Category Pie Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <CategoryPieChart
              title="Income by Category"
              subtitle={`Top-level income distribution in ${activePeriodLabel} · Click slice to inspect`}
              rows={topIncomeCategories}
              total={totalIncome}
              currency={currency}
              emptyText={`No categorized income in ${activePeriodLabel} yet.`}
              palette="income"
              onSelectCategory={(row) => openCellDrillDown(row, null)}
            />
            <CategoryPieChart
              title="Expenses by Category"
              subtitle={`Top-level expense distribution in ${activePeriodLabel} · Click slice to inspect`}
              rows={topExpenseCategories}
              total={totalExpenses}
              currency={currency}
              emptyText={`No categorized expenses in ${activePeriodLabel} yet.`}
              palette="expense"
              onSelectCategory={(row) => openCellDrillDown(row, null)}
            />
          </div>

          {/* Income and Expenses by Month (Paired Horizontal Stacked Bar Chart, Below Pie Charts) */}
          <CategoryMonthlyStackedBarChart
            year={activeYear}
            incomeRows={yearCatIncomeRows}
            expenseRows={yearCatExpenseRows}
            currency={currency}
            selectedMonths={selectedMonths}
            onSelectCategory={(row, mIdx) => openCellDrillDown(row, mIdx)}
          />

          {/* Largest Transactions Split into Income & Expenses (Configurable Threshold, Default > $500) */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Largest Transactions ({activePeriodLabel})
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {minLargeThreshold > 0
                    ? `Amounts over ${fmt(minLargeThreshold)}`
                    : 'All non-zero amounts'}
                  {onEditTransaction ? ' · Click a row to edit' : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="largest-tx-threshold"
                    className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
                  >
                    Over
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-2.5 text-xs font-mono text-slate-400">
                      {currencySymbol}
                    </span>
                    <input
                      id="largest-tx-threshold"
                      type="number"
                      min={0}
                      step={50}
                      value={minAmountInput}
                      onChange={(e) => setMinAmountInput(e.target.value)}
                      aria-label="Minimum transaction amount threshold"
                      className="w-24 min-h-[32px] pl-6 pr-2 py-1 bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                    />
                  </div>
                  {minLargeThreshold !== 500 && (
                    <button
                      type="button"
                      onClick={() => setMinAmountInput('500')}
                      className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      Reset ({currencySymbol}500)
                    </button>
                  )}
                </div>

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={includeExcludedLarge}
                    onChange={(e) => setIncludeExcludedLarge(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
                  />
                  <span>Include excluded</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
              {(
                [
                  {
                    key: 'income',
                    title: 'Largest Income',
                    rows: topIncomeTransactions,
                    emptyMsg:
                      minLargeThreshold > 0
                        ? `No income transactions over ${fmt(minLargeThreshold)} in ${activePeriodLabel}.`
                        : `No income transactions in ${activePeriodLabel}.`,
                    isIncome: true,
                  },
                  {
                    key: 'expense',
                    title: 'Largest Expenses',
                    rows: topExpenseTransactions,
                    emptyMsg:
                      minLargeThreshold > 0
                        ? `No expense transactions over ${fmt(minLargeThreshold)} in ${activePeriodLabel}.`
                        : `No expense transactions in ${activePeriodLabel}.`,
                    isIncome: false,
                  },
                ] as const
              ).map((group) => (
                <div
                  key={group.key}
                  className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <h3 className="font-display font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                      {group.title}
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {group.rows.length.toLocaleString()} transaction{group.rows.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="overflow-y-auto overflow-x-hidden max-h-[440px] thin-scrollbar">
                    <table className="w-full table-fixed border-collapse text-xs">
                      <colgroup>
                        <col className="w-9" />
                        <col />
                        <col className="w-24 sm:w-28" />
                      </colgroup>
                      <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#13191D] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                        <tr>
                          <th className="py-2 pl-3.5 pr-1 text-left">#</th>
                          <th className="py-2 px-2 text-left">Transaction</th>
                          <th className="py-2 pl-2 pr-3.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {group.rows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={3}
                              className="py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                            >
                              {group.emptyMsg}
                            </td>
                          </tr>
                        ) : (
                          group.rows.map((tx, idx) => {
                            const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
                            const catLabel = tx.categoryId
                              ? categoryDisplayNames.get(tx.categoryId) ?? 'Uncategorized'
                              : 'Uncategorized';
                            const noteText = tx.notes?.trim();

                            return (
                              <tr
                                key={tx.id}
                                onClick={() => onEditTransaction?.(tx)}
                                className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors ${
                                  onEditTransaction ? 'cursor-pointer' : ''
                                }`}
                              >
                                <td className="py-2 pl-3.5 pr-1 font-mono tabular-nums text-slate-400 align-top">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-2 align-top min-w-0">
                                  <p className="text-slate-900 dark:text-slate-100 font-medium break-words leading-snug">
                                    {tx.description}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 text-[11px]">
                                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                      {tx.date}
                                    </span>
                                    <span className="text-slate-300 dark:text-slate-700">·</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDrillDown({
                                          title: catLabel,
                                          subtitle: activePeriodLabel,
                                          year: activeYear,
                                          month:
                                            selectedMonthsArray.length === 1
                                              ? selectedMonthsArray[0]
                                              : null,
                                          months:
                                            selectedMonthsArray.length > 1
                                              ? selectedMonthsArray
                                              : undefined,
                                          categoryId: tx.categoryId ?? 'uncategorized',
                                          includeChildren: false,
                                          flowType:
                                            !tx.categoryId
                                              ? tx.amount >= 0
                                                ? 'income'
                                                : 'expense'
                                              : 'all',
                                          includeExcluded: cat?.type === 'excluded',
                                        });
                                      }}
                                      className={`hover:underline text-left break-words ${
                                        !tx.categoryId
                                          ? 'text-orange-600 dark:text-orange-400 font-semibold'
                                          : cat?.type === 'excluded'
                                          ? 'text-slate-400 dark:text-slate-500'
                                          : 'text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400'
                                      }`}
                                    >
                                      {catLabel}
                                    </button>
                                  </div>
                                  {noteText && (
                                    <p
                                      title={noteText}
                                      className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 break-words"
                                    >
                                      {noteText}
                                    </p>
                                  )}
                                </td>
                                <td
                                  className={`py-2 pl-2 pr-3.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap align-top ${
                                    group.isIncome
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-slate-900 dark:text-slate-100'
                                  }`}
                                >
                                  {fmt(tx.amount, true)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
