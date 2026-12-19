import { Fragment, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { AccountType, Category, DrillDownContext, Transaction } from '../types/finance';
import {
  ACCOUNT_TYPE_OPTIONS,
  formatCurrency,
  FULL_MONTH_NAMES,
  getAccountTypeLabel,
  MONTH_NAMES,
} from '../utils/defaults';
import { exportCashflowByAccountPdf } from '../utils/reportPdfExport';
import { downloadCsvRows, serializeDelimitedRows } from '../utils/tabularExport';
import { AccountMonthlyBarChart } from './AccountMonthlyBarChart';
import { AccountTypeIcon } from './AccountTypeIcon';
import { ReportActionsBar } from './ReportActionsBar';
import { ReportEmptyState } from './ReportEmptyState';

interface AccountSummaryViewProps {
  yearTransactions: Transaction[];
  allAccounts: string[];
  closedAccounts?: string[];
  accountTypes?: Record<string, AccountType>;
  categories?: Category[];
  hasTransactions: boolean;
  availableYears: number[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  currency: string;
  onDrillDown: (context: DrillDownContext) => void;
  onOpenImport: () => void;
  onGoToUncategorized?: () => void;
  hideTitle?: boolean;
}

interface AccountMatrixRow {
  account: string;
  months: number[];
  monthCredits: number[];
  monthDebits: number[];
  monthCounts: number[];
  yearTotal: number;
  txCount: number;
  inflows: number;
  outflows: number;
}

const ACCOUNT_TYPE_SORT_ORDER: Record<AccountType, number> = {
  cash: 0,
  chequing_savings: 1,
  credit: 2,
  investment: 3,
};

function MetricLabelCell({ variant }: { variant: 'account' | 'summary' }) {
  const isSummary = variant === 'summary';
  return (
    <td
      className={`sticky left-0 z-10 w-9 min-w-[34px] pl-2.5 pr-1.5 border-r border-slate-200/70 dark:border-slate-800 align-top ${
        isSummary
          ? 'bg-blue-50 dark:bg-[#131F33] py-2 text-slate-900 dark:text-slate-50'
          : 'bg-white dark:bg-[#161D22] py-1.5'
      }`}
    >
      <div className="text-right space-y-0.5 select-none">
        <div
          className={`text-[10px] leading-[15px] font-sans ${
            isSummary ? 'text-slate-500 dark:text-slate-400' : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          Cr
        </div>
        <div
          className={`text-[10px] leading-[15px] font-sans ${
            isSummary ? 'text-slate-500 dark:text-slate-400' : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          Dr
        </div>
        <div
          className={`text-[10px] leading-[16px] pt-0.5 border-t border-transparent font-sans ${
            isSummary
              ? 'text-slate-600 dark:text-slate-300 font-semibold'
              : 'text-slate-500 dark:text-slate-400 font-medium'
          }`}
        >
          Net
        </div>
        <div
          className={`text-[10px] leading-[15px] font-sans ${
            isSummary ? 'text-slate-500 dark:text-slate-400' : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          Tx
        </div>
      </div>
    </td>
  );
}

interface AccountCashflowMetricsCellProps {
  credits: number;
  debits: number;
  net: number;
  txCount: number;
  currency: string;
  onClick: () => void;
  variant: 'account-month' | 'account-total' | 'summary-month' | 'summary-total';
}

function AccountCashflowMetricsCell({
  credits,
  debits,
  net,
  txCount,
  currency,
  onClick,
  variant,
}: AccountCashflowMetricsCellProps) {
  const isSummary = variant === 'summary-month' || variant === 'summary-total';
  const isTotal = variant === 'account-total' || variant === 'summary-total';

  const tdClassName =
    variant === 'account-month'
      ? 'py-1.5 px-2 text-right font-mono tabular-nums align-top border-l border-slate-100 dark:border-slate-800/60'
      : variant === 'account-total'
      ? 'py-1.5 pl-2 pr-3.5 text-right font-mono tabular-nums align-top border-l border-slate-200/70 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/20'
      : variant === 'summary-month'
      ? 'py-2 px-2 text-right font-mono tabular-nums align-top border-l border-blue-200/50 dark:border-blue-900/40'
      : 'py-2 pl-2 pr-3.5 text-right font-mono tabular-nums align-top border-l border-slate-200/70 dark:border-slate-800';

  const mutedZeroClass = isSummary
    ? 'text-slate-400 dark:text-slate-500'
    : 'text-slate-300 dark:text-slate-600';

  let netClass: string;
  if (isSummary) {
    netClass = `border-blue-200/70 dark:border-blue-800/60 font-bold ${
      net >= 0 ? 'text-blue-700 dark:text-blue-300' : 'text-red-700 dark:text-red-400'
    }`;
  } else {
    const borderClass = isTotal
      ? 'border-slate-200/80 dark:border-slate-700/80'
      : 'border-slate-100 dark:border-slate-800/80';
    const negativeColor = isTotal
      ? 'text-slate-900 dark:text-slate-100'
      : 'text-slate-800 dark:text-slate-200';
    const toneClass =
      net > 0.004
        ? 'text-emerald-700 dark:text-emerald-400'
        : net < -0.004
        ? negativeColor
        : 'text-slate-500 dark:text-slate-400';
    netClass = `${borderClass} font-semibold ${toneClass}`;
  }

  const showDash = !isTotal && txCount === 0;

  return (
    <td className={tdClassName}>
      {showDash ? (
        <span className="text-slate-300 dark:text-slate-700 block py-2">—</span>
      ) : (
        <button
          type="button"
          onClick={onClick}
          className="w-full text-right space-y-0.5 group cursor-pointer"
        >
          <div
            className={`text-[10px] leading-[15px] ${
              credits > 0.004 ? 'text-emerald-700 dark:text-emerald-400' : mutedZeroClass
            }`}
          >
            {formatCurrency(credits, currency, { wholeDollars: true })}
          </div>
          <div
            className={`text-[10px] leading-[15px] ${
              debits > 0.004 ? 'text-rose-700 dark:text-rose-400' : mutedZeroClass
            }`}
          >
            {formatCurrency(debits, currency, { wholeDollars: true })}
          </div>
          <div className={`text-[11px] leading-[16px] pt-0.5 border-t group-hover:underline ${netClass}`}>
            {formatCurrency(net, currency, { wholeDollars: true, showPlus: true })}
          </div>
          <div
            className={`text-[10px] leading-[15px] ${
              isSummary ? 'text-slate-500 dark:text-slate-400' : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {txCount.toLocaleString()}
          </div>
        </button>
      )}
    </td>
  );
}

export function AccountSummaryView({
  yearTransactions,
  allAccounts,
  closedAccounts = [],
  accountTypes = {},
  categories = [],
  hasTransactions,
  availableYears,
  selectedYear,
  onSelectYear,
  currency,
  onDrillDown,
  onOpenImport,
  onGoToUncategorized,
  hideTitle = false,
}: AccountSummaryViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'unassigned' | AccountType>('all');
  const [hideInactive, setHideInactive] = useState(true);
  const { copied: copiedTsv, copyText } = useCopyToClipboard();

  const excludedCategoryIds = useMemo(() => {
    const ids = new Set<string>();
    for (const c of categories) {
      if (c.type === 'excluded') ids.add(c.id);
    }
    return ids;
  }, [categories]);

  const {
    accountRows,
    monthTotals,
    monthCredits,
    monthDebits,
    monthCounts,
    grandTotal,
    totalInflows,
    totalOutflows,
    creditTxCount,
    debitTxCount,
    activeAccountCount,
  } = useMemo(() => {
    const byAccount = new Map<string, AccountMatrixRow>();

    const createBlankRow = (acct: string): AccountMatrixRow => ({
      account: acct,
      months: new Array(12).fill(0),
      monthCredits: new Array(12).fill(0),
      monthDebits: new Array(12).fill(0),
      monthCounts: new Array(12).fill(0),
      yearTotal: 0,
      txCount: 0,
      inflows: 0,
      outflows: 0,
    });

    for (let i = 0; i < allAccounts.length; i += 1) {
      byAccount.set(allAccounts[i], createBlankRow(allAccounts[i]));
    }

    const mTotals = new Array(12).fill(0);
    const mCredits = new Array(12).fill(0);
    const mDebits = new Array(12).fill(0);
    const mCounts = new Array(12).fill(0);
    let totIn = 0;
    let totOut = 0;
    let netAll = 0;
    let creditCount = 0;
    let debitCount = 0;

    for (let i = 0; i < yearTransactions.length; i += 1) {
      const tx = yearTransactions[i];
      const acctName = tx.account?.trim() || 'Uncategorized Account';
      const monthIdx = Number(tx.date.slice(5, 7)) - 1;
      if (monthIdx < 0 || monthIdx > 11) continue;

      let row = byAccount.get(acctName);
      if (!row) {
        row = createBlankRow(acctName);
        byAccount.set(acctName, row);
      }

      row.monthCounts[monthIdx] += 1;
      row.txCount += 1;
      mCounts[monthIdx] += 1;

      const isExcluded = Boolean(tx.categoryId && excludedCategoryIds.has(tx.categoryId));
      if (!isExcluded) {
        row.months[monthIdx] += tx.amount;
        row.yearTotal += tx.amount;

        if (tx.amount >= 0) {
          row.monthCredits[monthIdx] += tx.amount;
          row.inflows += tx.amount;
          mCredits[monthIdx] += tx.amount;
          totIn += tx.amount;
          creditCount += 1;
        } else {
          row.monthDebits[monthIdx] += -tx.amount;
          row.outflows += -tx.amount;
          mDebits[monthIdx] += -tx.amount;
          totOut += -tx.amount;
          debitCount += 1;
        }

        mTotals[monthIdx] += tx.amount;
        netAll += tx.amount;
      }
    }

    const rows = Array.from(byAccount.values()).sort((a, b) => {
      const typeA = accountTypes[a.account];
      const typeB = accountTypes[b.account];
      const rankA = typeA ? ACCOUNT_TYPE_SORT_ORDER[typeA] : 99;
      const rankB = typeB ? ACCOUNT_TYPE_SORT_ORDER[typeB] : 99;
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      return a.account.localeCompare(b.account);
    });

    let activeCount = 0;
    for (let i = 0; i < rows.length; i += 1) {
      if (rows[i].txCount > 0) activeCount += 1;
    }

    return {
      accountRows: rows,
      monthTotals: mTotals,
      monthCredits: mCredits,
      monthDebits: mDebits,
      monthCounts: mCounts,
      grandTotal: netAll,
      totalInflows: totIn,
      totalOutflows: totOut,
      creditTxCount: creditCount,
      debitTxCount: debitCount,
      activeAccountCount: activeCount,
    };
  }, [yearTransactions, allAccounts, excludedCategoryIds, accountTypes]);

  const uncategorizedInYear = useMemo(() => {
    let count = 0;
    for (let i = 0; i < yearTransactions.length; i += 1) {
      if (!yearTransactions[i].categoryId) count += 1;
    }
    return count;
  }, [yearTransactions]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accountRows.filter((row) => {
      if (hideInactive && row.txCount === 0) return false;
      if (q && !row.account.toLowerCase().includes(q)) return false;
      const acctType = accountTypes[row.account] ?? null;
      if (typeFilter === 'unassigned' && acctType !== null) return false;
      if (typeFilter !== 'all' && typeFilter !== 'unassigned' && acctType !== typeFilter) return false;
      return true;
    });
  }, [accountRows, search, hideInactive, typeFilter, accountTypes]);

  const openAccountDrillDown = (account: string, monthIdx: number | null) => {
    const periodLabel =
      monthIdx !== null ? `${FULL_MONTH_NAMES[monthIdx]} ${selectedYear}` : `${selectedYear}`;
    onDrillDown({
      title: account,
      subtitle: periodLabel,
      year: selectedYear,
      month: monthIdx,
      account,
      flowType: 'all',
      includeExcluded: true,
    });
  };

  const openAllAccountsMonthDrillDown = (monthIdx: number | null) => {
    const periodLabel =
      monthIdx !== null ? `${FULL_MONTH_NAMES[monthIdx]} ${selectedYear}` : `${selectedYear}`;
    onDrillDown({
      title: 'All Accounts',
      subtitle: periodLabel,
      year: selectedYear,
      month: monthIdx,
      flowType: 'all',
      includeExcluded: true,
    });
  };

  const openAllAccountsCreditsDrillDown = () => {
    onDrillDown({
      title: 'All Accounts',
      subtitle: `${selectedYear} Credits / Inflows`,
      year: selectedYear,
      month: null,
      flowType: 'all',
      amountSign: 'positive',
      includeExcluded: false,
    });
  };

  const openAllAccountsDebitsDrillDown = () => {
    onDrillDown({
      title: 'All Accounts',
      subtitle: `${selectedYear} Debits / Outflows`,
      year: selectedYear,
      month: null,
      flowType: 'all',
      amountSign: 'negative',
      includeExcluded: false,
    });
  };

  const buildExportRows = (): Array<Array<string | number>> => {
    const rows: Array<Array<string | number>> = [['Account', 'Metric', ...MONTH_NAMES, 'Year Total']];

    for (const r of visibleRows) {
      rows.push([r.account, 'Credits', ...r.monthCredits.map((v) => v.toFixed(2)), r.inflows.toFixed(2)]);
      rows.push([r.account, 'Debits', ...r.monthDebits.map((v) => v.toFixed(2)), r.outflows.toFixed(2)]);
      rows.push([r.account, 'Net', ...r.months.map((v) => v.toFixed(2)), r.yearTotal.toFixed(2)]);
      rows.push([r.account, 'Transactions', ...r.monthCounts, r.txCount]);
    }

    rows.push(['All Accounts', 'Credits', ...monthCredits.map((v) => v.toFixed(2)), totalInflows.toFixed(2)]);
    rows.push(['All Accounts', 'Debits', ...monthDebits.map((v) => v.toFixed(2)), totalOutflows.toFixed(2)]);
    rows.push(['All Accounts', 'Net', ...monthTotals.map((v) => v.toFixed(2)), grandTotal.toFixed(2)]);
    rows.push(['All Accounts', 'Transactions', ...monthCounts, yearTransactions.length]);

    return rows;
  };

  const handleCopyTsv = () => {
    void copyText(serializeDelimitedRows(buildExportRows(), '\t'));
  };

  const handleDownloadCsv = () => {
    downloadCsvRows(buildExportRows(), `accounts-summary-${selectedYear}.csv`);
  };

  const handleExportPdf = () => {
    exportCashflowByAccountPdf({
      year: selectedYear,
      currency,
      accountRows: visibleRows,
      monthTotals,
      monthCredits,
      monthDebits,
      monthCounts,
      grandTotal,
      totalInflows,
      totalOutflows,
      totalTxCount: yearTransactions.length,
      hideInactive,
      searchQuery: search,
    });
  };

  if (!hasTransactions) {
    return (
      <ReportEmptyState
        heading="Account Cashflow"
        subheading="Monthly net activity and balances across every account"
        promptTitle="Import your statements to view account summaries"
        promptDescription="Once you import HomeBank (.xhb), CSV, or QFX files, every account's monthly inflows, outflows, and net totals will appear here with drill-down inspection."
        ctaLabel="Import Statement"
        onOpenImport={onOpenImport}
      />
    );
  }

  return (
    <div className="space-y-3.5">
      {!hideTitle && (
        <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50 tracking-tight">
          Account Cashflow
        </h1>
      )}
      <ReportActionsBar
        year={selectedYear}
        availableYears={availableYears}
        onSelectYear={onSelectYear}
        yearAriaLabel="Select account summary year"
        transactionCount={yearTransactions.length}
        uncategorizedCount={uncategorizedInYear}
        onGoToUncategorized={onGoToUncategorized}
        summary={
          <span>
            {activeAccountCount}/{accountRows.length} active account
            {accountRows.length === 1 ? '' : 's'}
          </span>
        }
        copiedTsv={copiedTsv}
        onCopyTsv={handleCopyTsv}
        onExportCsv={handleDownloadCsv}
        onExportPdf={handleExportPdf}
      />

      {/* 3-Column KPI Strip */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
        <button
          type="button"
          onClick={openAllAccountsCreditsDrillDown}
          className="min-w-0 text-left bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 hover:border-blue-500/50 transition-colors"
        >
          <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Total Credits / Inflows
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-[13px] sm:text-xl font-bold text-emerald-700 dark:text-emerald-400 truncate">
            {formatCurrency(totalInflows, currency, { wholeDollars: true })}
          </p>
          <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400 font-mono tabular-nums truncate">
            {creditTxCount.toLocaleString()} transaction{creditTxCount === 1 ? '' : 's'}
          </p>
        </button>

        <button
          type="button"
          onClick={openAllAccountsDebitsDrillDown}
          className="min-w-0 text-left bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 hover:border-blue-500/50 transition-colors"
        >
          <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Total Debits / Outflows
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-[13px] sm:text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
            {formatCurrency(totalOutflows, currency, { wholeDollars: true })}
          </p>
          <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400 font-mono tabular-nums truncate">
            {debitTxCount.toLocaleString()} transaction{debitTxCount === 1 ? '' : 's'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => openAllAccountsMonthDrillDown(null)}
          className="min-w-0 text-left bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 hover:border-blue-500/50 transition-colors"
        >
          <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Combined Net ({selectedYear})
          </p>
          <p
            className={`mt-0.5 font-mono tabular-nums text-[13px] sm:text-xl font-bold truncate ${
              grandTotal >= 0
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatCurrency(grandTotal, currency, { wholeDollars: true, showPlus: true })}
          </p>
          <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400 font-mono tabular-nums truncate">
            {yearTransactions.length.toLocaleString()} transaction{yearTransactions.length === 1 ? '' : 's'}
          </p>
        </button>
      </div>

      {/* Accounts × Month Matrix */}
      <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              {selectedYear} Account Cashflow
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Credits (Cr), Debits (Dr), Net &amp; Transactions (Tx) · Excluded categories omitted
              from sums · Click any cell to inspect
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by account type"
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as 'all' | 'unassigned' | AccountType)
              }
              className="min-h-[32px] px-2.5 py-1 bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              <option value="all">All types</option>
              {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              <option value="unassigned">Unassigned</option>
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter accounts…"
                aria-label="Filter accounts"
                className="min-h-[32px] pl-8 pr-2.5 py-1 bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 w-44"
              />
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={hideInactive}
                onChange={(e) => setHideInactive(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
              />
              <span>Active in {selectedYear} only</span>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto thin-scrollbar">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-medium">
                <th
                  aria-label="Metric"
                  className="sticky left-0 z-10 bg-slate-50 dark:bg-[#13191D] py-2 pl-2.5 pr-1.5 w-9 min-w-[34px] border-r border-slate-200/70 dark:border-slate-800"
                />
                {MONTH_NAMES.map((m, idx) => (
                  <th
                    key={m}
                    className="py-2 px-2 text-right min-w-[62px] border-l border-slate-200/50 dark:border-slate-800/70"
                  >
                    <button
                      type="button"
                      onClick={() => openAllAccountsMonthDrillDown(idx)}
                      className="hover:text-blue-600 dark:hover:text-blue-400 font-medium"
                    >
                      {m}
                    </button>
                  </th>
                ))}
                <th className="py-2 pl-2 pr-3.5 text-right min-w-[72px] font-semibold text-slate-700 dark:text-slate-200 border-l border-slate-200/70 dark:border-slate-800">
                  Total
                </th>
              </tr>
            </thead>

            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={14}
                    className="py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No accounts match your filter for {selectedYear}.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <Fragment key={row.account}>
                    <tr
                      className={`bg-slate-50/85 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 ${
                        row.txCount === 0 ? 'opacity-60' : ''
                      }`}
                    >
                      <td colSpan={14} className="py-1.5 px-3.5">
                        <div className="sticky left-3.5 inline-flex flex-wrap items-center gap-2 max-w-full">
                          <button
                            type="button"
                            onClick={() => openAccountDrillDown(row.account, null)}
                            className="inline-flex items-center gap-1.5 text-left group min-w-0 cursor-pointer"
                          >
                            <AccountTypeIcon
                              type={accountTypes[row.account]}
                              className="w-3.5 h-3.5 shrink-0"
                            />
                            <span className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                              {row.account}
                            </span>
                          </button>
                          {getAccountTypeLabel(accountTypes[row.account]) && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {getAccountTypeLabel(accountTypes[row.account])}
                            </span>
                          )}
                          {closedAccounts.includes(row.account) && (
                            <span className="text-[10px] font-medium font-sans leading-tight px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                              Closed
                            </span>
                          )}
                          {row.txCount === 0 && (
                            <span className="text-[11px] italic text-slate-400 dark:text-slate-500">
                              No activity in {selectedYear}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>

                    {row.txCount > 0 && (
                      <tr className="border-t border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors">
                        <MetricLabelCell variant="account" />

                        {row.months.map((val, mIdx) => (
                          <AccountCashflowMetricsCell
                            key={mIdx}
                            variant="account-month"
                            credits={row.monthCredits[mIdx]}
                            debits={row.monthDebits[mIdx]}
                            net={val}
                            txCount={row.monthCounts[mIdx]}
                            currency={currency}
                            onClick={() => openAccountDrillDown(row.account, mIdx)}
                          />
                        ))}

                        <AccountCashflowMetricsCell
                          variant="account-total"
                          credits={row.inflows}
                          debits={row.outflows}
                          net={row.yearTotal}
                          txCount={row.txCount}
                          currency={currency}
                          onClick={() => openAccountDrillDown(row.account, null)}
                        />
                      </tr>
                    )}
                  </Fragment>
                ))
              )}

              {/* ALL ACCOUNTS SUMMARY ROW */}
              <tr className="bg-blue-50/90 dark:bg-blue-950/50 border-t-2 border-slate-200 dark:border-slate-700">
                <td colSpan={14} className="py-1.5 px-3.5">
                  <div className="sticky left-3.5 inline-flex items-center font-bold text-slate-900 dark:text-slate-50">
                    All Accounts
                  </div>
                </td>
              </tr>
              <tr className="bg-blue-50/70 dark:bg-blue-950/30 border-t border-blue-200/60 dark:border-blue-900/40">
                <MetricLabelCell variant="summary" />

                {monthTotals.map((val, mIdx) => (
                  <AccountCashflowMetricsCell
                    key={mIdx}
                    variant="summary-month"
                    credits={monthCredits[mIdx]}
                    debits={monthDebits[mIdx]}
                    net={val}
                    txCount={monthCounts[mIdx]}
                    currency={currency}
                    onClick={() => openAllAccountsMonthDrillDown(mIdx)}
                  />
                ))}

                <AccountCashflowMetricsCell
                  variant="summary-total"
                  credits={totalInflows}
                  debits={totalOutflows}
                  net={grandTotal}
                  txCount={yearTransactions.length}
                  currency={currency}
                  onClick={() => openAllAccountsMonthDrillDown(null)}
                />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Per-Account Credit vs Debit Monthly Bar Charts */}
      <AccountMonthlyBarChart
        year={selectedYear}
        rows={visibleRows}
        closedAccounts={closedAccounts}
        accountTypes={accountTypes}
        currency={currency}
        onSelectAccountMonth={openAccountDrillDown}
      />
    </div>
  );
}
