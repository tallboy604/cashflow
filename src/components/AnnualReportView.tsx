import { useEffect, useMemo, useState } from 'react';
import { BarChart3, GitCompare, Landmark, Table2 } from 'lucide-react';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { AccountType, Category, DrillDownContext, FlowType, Transaction } from '../types/finance';
import { computeAnnualCashflow, MatrixRow } from '../utils/cashflowMatrix';
import {
  buildCategoryDisplayNameMap,
  formatCurrency,
  FULL_MONTH_NAMES,
  MONTH_NAMES,
} from '../utils/defaults';
import { exportOverviewPdf } from '../utils/reportPdfExport';
import { downloadCsvRows, serializeDelimitedRows } from '../utils/tabularExport';
import { AccountSummaryView } from './AccountSummaryView';
import {
  AnnualOverviewFilterButtons,
  UNCATEGORIZED_FILTER_ID,
} from './AnnualOverviewFilterButtons';
import { CashflowMatrixView } from './CashflowMatrixView';
import { CategoryAveragesComparisonView } from './CategoryAveragesComparisonView';
import { CategoryMonthlyStackedBarChart } from './CategoryMonthlyStackedBarChart';
import { CategoryPieChart } from './CategoryPieChart';
import { OverviewLargestTransactions } from './OverviewLargestTransactions';
import { ReportActionsBar } from './ReportActionsBar';
import { ReportEmptyState } from './ReportEmptyState';

export type ReportSubTab =
  | 'overview'
  | 'category-month'
  | 'account-month'
  | 'comparison';

const REPORT_TABS = [
  {
    id: 'overview' as const,
    label: 'Overview',
    hint: 'KPIs & monthly totals',
    icon: BarChart3,
    getDescription: (year: number) => `Overview, KPIs & largest transactions in ${year}`,
  },
  {
    id: 'category-month' as const,
    label: 'Category Cashflow',
    hint: 'Matrix & monthly bars',
    icon: Table2,
    getDescription: (year: number) => `Category cashflow across months in ${year}`,
  },
  {
    id: 'account-month' as const,
    label: 'Account Cashflow',
    hint: 'Types, Cr/Dr & charts',
    icon: Landmark,
    getDescription: (year: number) => `Account cashflow across months in ${year}`,
  },
  {
    id: 'comparison' as const,
    label: 'YoY Comparison',
    hint: 'Multi-year averages',
    icon: GitCompare,
    getDescription: (year: number) => `Year-over-year monthly category averages for ${year}`,
  },
] as const;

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
  const { copied: copiedTsv, copyText } = useCopyToClipboard();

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

    for (let i = 0; i < overviewTransactions.length; i += 1) {
      const tx = overviewTransactions[i];
      const absAmt = Math.abs(tx.amount);
      if (minLargeThreshold > 0 ? absAmt <= minLargeThreshold : absAmt <= 0) continue;

      const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
      if (!includeExcludedLarge && cat?.type === 'excluded') continue;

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
  }, [overviewTransactions, categoryMap, includeExcludedLarge, minLargeThreshold]);

  const savingsRate =
    totalIncome > 0 ? ((netCashflow / totalIncome) * 100).toFixed(1) : '0.0';

  const fmt = (amount: number, showPlus = false) =>
    formatCurrency(amount, currency, { wholeDollars: true, showPlus });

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
    const useSingleMonth =
      monthIdx !== null ? monthIdx : selectedMonthsArray.length === 1 ? selectedMonthsArray[0] : null;
    const useMultiMonths =
      monthIdx === null && selectedMonthsArray.length > 1 ? selectedMonthsArray : undefined;
    const periodLabel =
      monthIdx !== null ? `${FULL_MONTH_NAMES[monthIdx]} ${activeYear}` : activePeriodLabel;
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
    const useSingleMonth =
      monthIdx !== null ? monthIdx : selectedMonthsArray.length === 1 ? selectedMonthsArray[0] : null;
    const useMultiMonths =
      monthIdx === null && selectedMonthsArray.length > 1 ? selectedMonthsArray : undefined;
    const periodLabel =
      monthIdx !== null ? `${FULL_MONTH_NAMES[monthIdx]} ${activeYear}` : activePeriodLabel;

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

  const buildOverviewExportRows = (): Array<Array<string | number>> => [
    ['Section', 'Label', 'Amount', 'Details'],
    ['Summary', 'Period', activePeriodLabel, `${effectiveActiveMonthCount} active mo`],
    ['Summary', 'Total Income', totalIncome.toFixed(2), `${(totalIncome / effectiveActiveMonthCount).toFixed(2)} / mo avg`],
    ['Summary', 'Total Expenses', totalExpenses.toFixed(2), `${(totalExpenses / effectiveActiveMonthCount).toFixed(2)} / mo avg`],
    ['Summary', 'Net Cashflow', netCashflow.toFixed(2), `${savingsRate}% savings rate`],
    [],
    ['Monthly Totals', 'Month', 'Income', 'Expenses', 'Net'],
    ...MONTH_NAMES.map((m, idx) => [
      'Monthly Totals',
      m,
      incomeMonthTotals[idx].toFixed(2),
      expenseMonthTotals[idx].toFixed(2),
      netMonthTotals[idx].toFixed(2),
    ]),
    ['Monthly Totals', 'Total', totalIncome.toFixed(2), totalExpenses.toFixed(2), netCashflow.toFixed(2)],
    [],
    ['Income by Category', 'Category', 'Amount', 'Monthly Avg'],
    ...topIncomeCategories.map((r) => [
      'Income by Category',
      r.name,
      r.yearTotal.toFixed(2),
      (r.yearTotal / effectiveActiveMonthCount).toFixed(2),
    ]),
    [],
    ['Expenses by Category', 'Category', 'Amount', 'Monthly Avg'],
    ...topExpenseCategories.map((r) => [
      'Expenses by Category',
      r.name,
      r.yearTotal.toFixed(2),
      (r.yearTotal / effectiveActiveMonthCount).toFixed(2),
    ]),
  ];

  const handleCopyTsv = () => {
    void copyText(serializeDelimitedRows(buildOverviewExportRows(), '\t'));
  };

  const handleDownloadCsv = () => {
    downloadCsvRows(buildOverviewExportRows(), `overview-report-${activeYear}.csv`);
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

  const activeTabMeta = REPORT_TABS.find((tab) => tab.id === currentSubTab) ?? REPORT_TABS[0];

  if (!hasTransactions) {
    return (
      <ReportEmptyState
        heading="Annual Cashflow Report"
        subheading="Monthly income, expenses, and spending breakdown"
        promptTitle="Import your statements to build your annual report"
        promptDescription="Once you import WealthSimple CSV or bank QFX files, your monthly category totals, charts, and drill-down breakdowns appear here automatically."
        ctaLabel="Import CSV / QFX"
        onOpenImport={onOpenImport}
      />
    );
  }

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50 tracking-tight">
          Reports
        </h1>
      </div>

      <nav
        aria-label="Select report view"
        className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-1 sm:p-1.5 grid grid-cols-2 lg:grid-cols-4 gap-1 sm:gap-1.5 shadow-2xs"
      >
        {REPORT_TABS.map((tab) => {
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
                    isActive ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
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
          {activeTabMeta.label}
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {activeTabMeta.getDescription(activeYear)}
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
            summary={selectedMonths.size < 12 ? <span>{activePeriodLabel}</span> : undefined}
            copiedTsv={copiedTsv}
            onCopyTsv={handleCopyTsv}
            onExportCsv={handleDownloadCsv}
            onExportPdf={handleExportPdf}
          />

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
              onClick={() =>
                openMonthFlowDrillDown('expense', null, `${activePeriodLabel} Expenses`)
              }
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

          {/* Income and Expenses by Month */}
          <CategoryMonthlyStackedBarChart
            year={activeYear}
            incomeRows={yearCatIncomeRows}
            expenseRows={yearCatExpenseRows}
            currency={currency}
            selectedMonths={selectedMonths}
            onSelectCategory={(row, mIdx) => openCellDrillDown(row, mIdx)}
          />

          <OverviewLargestTransactions
            activeYear={activeYear}
            activePeriodLabel={activePeriodLabel}
            selectedMonthsArray={selectedMonthsArray}
            currency={currency}
            minAmountInput={minAmountInput}
            onChangeMinAmountInput={setMinAmountInput}
            minLargeThreshold={minLargeThreshold}
            includeExcludedLarge={includeExcludedLarge}
            onChangeIncludeExcludedLarge={setIncludeExcludedLarge}
            topIncomeTransactions={topIncomeTransactions}
            topExpenseTransactions={topExpenseTransactions}
            categoryMap={categoryMap}
            categoryDisplayNames={categoryDisplayNames}
            onDrillDown={onDrillDown}
            onEditTransaction={onEditTransaction}
          />
        </>
      )}
    </div>
  );
}
