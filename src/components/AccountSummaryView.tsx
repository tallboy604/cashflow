import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search, Upload } from 'lucide-react';
import { AccountType, Category, DrillDownContext, Transaction } from '../types/finance';
import {
  ACCOUNT_TYPE_OPTIONS,
  formatCurrency,
  FULL_MONTH_NAMES,
  getAccountTypeLabel,
  MONTH_NAMES,
} from '../utils/defaults';
import { exportCashflowByAccountPdf } from '../utils/reportPdfExport';
import { AccountMonthlyBarChart, renderAccountTypeIcon } from './AccountMonthlyBarChart';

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
  hideTitle = false,
}: AccountSummaryViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'unassigned' | AccountType>('all');
  const [hideInactive, setHideInactive] = useState(true);
  const [copiedTsv, setCopiedTsv] = useState(false);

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
    activeAccountCount,
  } = useMemo(() => {
    const byAccount = new Map<string, AccountMatrixRow>();

    for (let i = 0; i < allAccounts.length; i += 1) {
      const acct = allAccounts[i];
      byAccount.set(acct, {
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
    }

    const mTotals = new Array(12).fill(0);
    const mCredits = new Array(12).fill(0);
    const mDebits = new Array(12).fill(0);
    const mCounts = new Array(12).fill(0);
    let totIn = 0;
    let totOut = 0;
    let netAll = 0;

    for (let i = 0; i < yearTransactions.length; i += 1) {
      const tx = yearTransactions[i];
      const acctName = tx.account?.trim() || 'Uncategorized Account';
      const monthIdx = Number(tx.date.slice(5, 7)) - 1;
      if (monthIdx < 0 || monthIdx > 11) continue;

      let row = byAccount.get(acctName);
      if (!row) {
        row = {
          account: acctName,
          months: new Array(12).fill(0),
          monthCredits: new Array(12).fill(0),
          monthDebits: new Array(12).fill(0),
          monthCounts: new Array(12).fill(0),
          yearTotal: 0,
          txCount: 0,
          inflows: 0,
          outflows: 0,
        };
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
        } else {
          row.monthDebits[monthIdx] += -tx.amount;
          row.outflows += -tx.amount;
          mDebits[monthIdx] += -tx.amount;
          totOut += -tx.amount;
        }

        mTotals[monthIdx] += tx.amount;
        netAll += tx.amount;
      }
    }

    const rows = Array.from(byAccount.values()).sort((a, b) => {
      // Accounts with activity in selected year first, then alphabetical
      if ((a.txCount > 0) !== (b.txCount > 0)) {
        return a.txCount > 0 ? -1 : 1;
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
      activeAccountCount: activeCount,
    };
  }, [yearTransactions, allAccounts, excludedCategoryIds]);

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

  const buildCsvOrTsv = (sep: '\t' | ',') => {
    const esc = (val: string | number) => {
      const s = String(val);
      if (sep === ',' && (s.includes(',') || s.includes('"'))) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const header = ['Account', 'Metric', ...MONTH_NAMES, 'Year Total'].map(esc).join(sep);
    const lines = [header];

    for (const r of visibleRows) {
      lines.push(
        [r.account, 'Credits', ...r.monthCredits.map((v) => v.toFixed(2)), r.inflows.toFixed(2)]
          .map(esc)
          .join(sep)
      );
      lines.push(
        [r.account, 'Debits', ...r.monthDebits.map((v) => v.toFixed(2)), r.outflows.toFixed(2)]
          .map(esc)
          .join(sep)
      );
      lines.push(
        [r.account, 'Net', ...r.months.map((v) => v.toFixed(2)), r.yearTotal.toFixed(2)]
          .map(esc)
          .join(sep)
      );
      lines.push(
        [r.account, 'Transactions', ...r.monthCounts, r.txCount]
          .map(esc)
          .join(sep)
      );
    }
    lines.push(
      ['All Accounts', 'Credits', ...monthCredits.map((v) => v.toFixed(2)), totalInflows.toFixed(2)]
        .map(esc)
        .join(sep)
    );
    lines.push(
      ['All Accounts', 'Debits', ...monthDebits.map((v) => v.toFixed(2)), totalOutflows.toFixed(2)]
        .map(esc)
        .join(sep)
    );
    lines.push(
      ['All Accounts', 'Net', ...monthTotals.map((v) => v.toFixed(2)), grandTotal.toFixed(2)]
        .map(esc)
        .join(sep)
    );
    lines.push(
      ['All Accounts', 'Transactions', ...monthCounts, yearTransactions.length]
        .map(esc)
        .join(sep)
    );
    return lines.join('\n');
  };

  const handleCopyTsv = async () => {
    try {
      await navigator.clipboard.writeText(buildCsvOrTsv('\t'));
      setCopiedTsv(true);
      setTimeout(() => setCopiedTsv(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCsv = () => {
    const blob = new Blob([buildCsvOrTsv(',')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `accounts-summary-${selectedYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
      <div className="space-y-6">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-50 tracking-tight">
            Cashflow by Account
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Monthly net activity and balances across every account
          </p>
        </div>
        <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-4">
          <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100">
            Import your statements to view account summaries
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Once you import HomeBank (.xhb), CSV, or QFX files, every account&apos;s monthly inflows, outflows, and net totals will appear here with drill-down inspection.
          </p>
          <button
            type="button"
            onClick={onOpenImport}
            className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4" />
            Import Statement
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Header + Year Dropdown + Export */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        {!hideTitle ? (
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50 tracking-tight">
              Cashflow by Account
            </h1>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {activeAccountCount} active of {accountRows.length} account{accountRows.length === 1 ? '' : 's'} in {selectedYear}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {activeAccountCount} active of {accountRows.length} account{accountRows.length === 1 ? '' : 's'} in {selectedYear}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Select account summary year"
            value={selectedYear}
            onChange={(e) => onSelectYear(Number(e.target.value))}
            className="min-h-[36px] bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>{y}</option>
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

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Accounts
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
            {accountRows.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
            {activeAccountCount} with activity in {selectedYear}
          </p>
        </div>

        <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Credits / Inflows
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-lg sm:text-xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatCurrency(totalInflows, currency, { wholeDollars: true })}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
            Includes deposits &amp; transfers in
          </p>
        </div>

        <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Debits / Outflows
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
            {formatCurrency(totalOutflows, currency, { wholeDollars: true })}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
            Includes payments &amp; transfers out
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAllAccountsMonthDrillDown(null)}
          className="text-left bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 hover:border-blue-500/50 transition-colors"
        >
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Combined Net ({selectedYear})
          </p>
          <p
            className={`mt-0.5 font-mono tabular-nums text-lg sm:text-xl font-bold ${
              grandTotal >= 0
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatCurrency(grandTotal, currency, { wholeDollars: true, showPlus: true })}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
            {yearTransactions.length.toLocaleString()} transactions · Click to inspect
          </p>
        </button>
      </div>

      {/* Accounts × Month Matrix */}
      <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              {selectedYear} Cashflow by Account
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Credits (Cr), Debits (Dr), Net &amp; Transactions (Tx) · Excluded categories omitted from sums · Click any cell to inspect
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
                <th className="sticky left-0 z-10 bg-slate-50 dark:bg-[#13191D] py-2 pl-3.5 pr-2.5 text-left min-w-[184px] border-r border-slate-200/70 dark:border-slate-800">
                  Account
                </th>
                {MONTH_NAMES.map((m, idx) => (
                  <th
                    key={m}
                    className="py-2 px-2 text-right min-w-[66px] border-l border-slate-200/50 dark:border-slate-800/70"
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
                <th className="py-2 pl-2 pr-3.5 text-right min-w-[78px] font-semibold text-slate-700 dark:text-slate-200 border-l border-slate-200/70 dark:border-slate-800">
                  Total
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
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
                  <tr
                    key={row.account}
                    className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors ${
                      row.txCount === 0 ? 'opacity-55' : ''
                    }`}
                  >
                    <td className="sticky left-0 z-10 bg-white dark:bg-[#161D22] py-1.5 pl-3.5 pr-2.5 border-r border-slate-200/70 dark:border-slate-800 align-top">
                      <div className="flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => openAccountDrillDown(row.account, null)}
                          className="text-left min-w-0 flex-1 group"
                        >
                          <div className="flex items-center gap-1.5">
                            {renderAccountTypeIcon(accountTypes[row.account], 'w-3.5 h-3.5 shrink-0')}
                            <p className="font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate max-w-[126px]">
                              {row.account}
                            </p>
                            {closedAccounts.includes(row.account) && (
                              <span className="text-[10px] font-medium font-sans px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                                Closed
                              </span>
                            )}
                          </div>
                          {getAccountTypeLabel(accountTypes[row.account]) && (
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate mt-0.5 pl-5">
                              {getAccountTypeLabel(accountTypes[row.account])}
                            </p>
                          )}
                        </button>

                        {row.txCount > 0 && (
                          <div className="text-right space-y-0.5 shrink-0 select-none">
                            <div className="text-[10px] leading-[15px] text-slate-400 dark:text-slate-500 font-sans">
                              Cr
                            </div>
                            <div className="text-[10px] leading-[15px] text-slate-400 dark:text-slate-500 font-sans">
                              Dr
                            </div>
                            <div className="text-[10px] leading-[16px] pt-0.5 border-t border-transparent text-slate-500 dark:text-slate-400 font-sans font-medium">
                              Net
                            </div>
                            <div className="text-[10px] leading-[15px] text-slate-400 dark:text-slate-500 font-sans">
                              Tx
                            </div>
                          </div>
                        )}
                      </div>
                    </td>

                    {row.months.map((val, mIdx) => {
                      const txCount = row.monthCounts[mIdx];
                      const credits = row.monthCredits[mIdx];
                      const debits = row.monthDebits[mIdx];
                      const hasActivity = txCount > 0;
                      return (
                        <td
                          key={mIdx}
                          className="py-1.5 px-2 text-right font-mono tabular-nums align-top border-l border-slate-100 dark:border-slate-800/60"
                        >
                          {hasActivity ? (
                            <button
                              type="button"
                              onClick={() => openAccountDrillDown(row.account, mIdx)}
                              className="w-full text-right space-y-0.5 group cursor-pointer"
                            >
                              <div
                                className={`text-[10px] leading-[15px] ${
                                  credits > 0.004
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-300 dark:text-slate-600'
                                }`}
                              >
                                {formatCurrency(credits, currency, { wholeDollars: true })}
                              </div>
                              <div
                                className={`text-[10px] leading-[15px] ${
                                  debits > 0.004
                                    ? 'text-rose-700 dark:text-rose-400'
                                    : 'text-slate-300 dark:text-slate-600'
                                }`}
                              >
                                {formatCurrency(debits, currency, { wholeDollars: true })}
                              </div>
                              <div
                                className={`text-[11px] leading-[16px] pt-0.5 border-t border-slate-100 dark:border-slate-800/80 font-semibold group-hover:underline ${
                                  val > 0.004
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : val < -0.004
                                    ? 'text-slate-800 dark:text-slate-200'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {formatCurrency(val, currency, { wholeDollars: true, showPlus: true })}
                              </div>
                              <div className="text-[10px] leading-[15px] text-slate-400 dark:text-slate-500">
                                {txCount.toLocaleString()}
                              </div>
                            </button>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-700 block py-2">—</span>
                          )}
                        </td>
                      );
                    })}

                    <td className="py-1.5 pl-2 pr-3.5 text-right font-mono tabular-nums align-top border-l border-slate-200/70 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/20">
                      {row.txCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => openAccountDrillDown(row.account, null)}
                          className="w-full text-right space-y-0.5 group cursor-pointer"
                        >
                          <div
                            className={`text-[10px] leading-[15px] ${
                              row.inflows > 0.004
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          >
                            {formatCurrency(row.inflows, currency, { wholeDollars: true })}
                          </div>
                          <div
                            className={`text-[10px] leading-[15px] ${
                              row.outflows > 0.004
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          >
                            {formatCurrency(row.outflows, currency, { wholeDollars: true })}
                          </div>
                          <div
                            className={`text-[11px] leading-[16px] pt-0.5 border-t border-slate-200/80 dark:border-slate-700/80 font-semibold group-hover:underline ${
                              row.yearTotal > 0.004
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : row.yearTotal < -0.004
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {formatCurrency(row.yearTotal, currency, { wholeDollars: true, showPlus: true })}
                          </div>
                          <div className="text-[10px] leading-[15px] text-slate-400 dark:text-slate-500">
                            {row.txCount.toLocaleString()}
                          </div>
                        </button>
                      ) : (
                        <span className="text-slate-300 dark:text-slate-700 block py-2">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}

              {/* ALL ACCOUNTS SUMMARY ROW */}
              <tr className="bg-blue-50/70 dark:bg-blue-950/30 border-t-2 border-slate-200 dark:border-slate-700">
                <td className="sticky left-0 z-10 bg-blue-50 dark:bg-[#131F33] py-2 pl-3.5 pr-2.5 text-slate-900 dark:text-slate-50 border-r border-slate-200/70 dark:border-slate-800 align-top">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="font-bold">All Accounts</div>
                    <div className="text-right space-y-0.5 shrink-0 select-none">
                      <div className="text-[10px] leading-[15px] text-slate-500 dark:text-slate-400 font-sans">
                        Cr
                      </div>
                      <div className="text-[10px] leading-[15px] text-slate-500 dark:text-slate-400 font-sans">
                        Dr
                      </div>
                      <div className="text-[10px] leading-[16px] pt-0.5 border-t border-transparent text-slate-600 dark:text-slate-300 font-sans font-semibold">
                        Net
                      </div>
                      <div className="text-[10px] leading-[15px] text-slate-500 dark:text-slate-400 font-sans">
                        Tx
                      </div>
                    </div>
                  </div>
                </td>
                {monthTotals.map((val, mIdx) => {
                  const txCount = monthCounts[mIdx];
                  const credits = monthCredits[mIdx];
                  const debits = monthDebits[mIdx];
                  return (
                    <td
                      key={mIdx}
                      className="py-2 px-2 text-right font-mono tabular-nums align-top border-l border-blue-200/50 dark:border-blue-900/40"
                    >
                      {txCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => openAllAccountsMonthDrillDown(mIdx)}
                          className="w-full text-right space-y-0.5 group cursor-pointer"
                        >
                          <div
                            className={`text-[10px] leading-[15px] ${
                              credits > 0.004
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {formatCurrency(credits, currency, { wholeDollars: true })}
                          </div>
                          <div
                            className={`text-[10px] leading-[15px] ${
                              debits > 0.004
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {formatCurrency(debits, currency, { wholeDollars: true })}
                          </div>
                          <div
                            className={`text-[11px] leading-[16px] pt-0.5 border-t border-blue-200/70 dark:border-blue-800/60 font-bold group-hover:underline ${
                              val >= 0
                                ? 'text-blue-700 dark:text-blue-300'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {formatCurrency(val, currency, { wholeDollars: true, showPlus: true })}
                          </div>
                          <div className="text-[10px] leading-[15px] text-slate-500 dark:text-slate-400">
                            {txCount.toLocaleString()}
                          </div>
                        </button>
                      ) : (
                        <span className="text-slate-300 dark:text-slate-700 block py-2">—</span>
                      )}
                    </td>
                  );
                })}
                <td className="py-2 pl-2 pr-3.5 text-right font-mono tabular-nums align-top border-l border-slate-200/70 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openAllAccountsMonthDrillDown(null)}
                    className="w-full text-right space-y-0.5 group cursor-pointer"
                  >
                    <div
                      className={`text-[10px] leading-[15px] ${
                        totalInflows > 0.004
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {formatCurrency(totalInflows, currency, { wholeDollars: true })}
                    </div>
                    <div
                      className={`text-[10px] leading-[15px] ${
                        totalOutflows > 0.004
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {formatCurrency(totalOutflows, currency, { wholeDollars: true })}
                    </div>
                    <div
                      className={`text-[11px] leading-[16px] pt-0.5 border-t border-blue-200/70 dark:border-blue-800/60 font-bold group-hover:underline ${
                        grandTotal >= 0
                          ? 'text-blue-700 dark:text-blue-300'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {formatCurrency(grandTotal, currency, { wholeDollars: true, showPlus: true })}
                    </div>
                    <div className="text-[10px] leading-[15px] text-slate-500 dark:text-slate-400">
                      {yearTransactions.length.toLocaleString()}
                    </div>
                  </button>
                </td>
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
