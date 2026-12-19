import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Download,
  FileInput,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { Category, FlowType, Transaction } from '../types/finance';
import { expandCategoryIdsWithDescendants } from '../utils/categories';
import {
  buildCategoryDisplayNameMap,
  formatCurrency,
  FULL_MONTH_NAMES,
} from '../utils/defaults';
import { downloadCsvRows, downloadXlsxRows } from '../utils/tabularExport';
import { CategorySelect } from './CategorySelect';
import { PaginationControls } from './PaginationControls';

interface TransactionsViewProps {
  transactions: Transaction[];
  categories: Category[];
  accounts: string[];
  currency: string;
  onQuickCategorize: (txId: string, categoryId: string | null) => void;
  onBulkCategorize: (txIds: string[], categoryId: string | null) => void;
  onBulkSetFlow: (txIds: string[], direction: 'income' | 'expense') => void;
  onBulkSetAccount: (txIds: string[], account: string) => void;
  onBulkSetNote: (txIds: string[], note: string) => void;
  onBulkDelete: (txIds: string[]) => void;
  onEditTransaction: (tx: Transaction) => void;
  onAddTransaction: () => void;
  onOpenImport: () => void;
  onRunAutoCategorize: () => void;
}

type SortField = 'date' | 'description' | 'category' | 'amount';

const PAGE_SIZE = 75;

export function TransactionsView({
  transactions,
  categories,
  accounts,
  currency,
  onQuickCategorize,
  onBulkCategorize,
  onBulkSetFlow,
  onBulkSetAccount,
  onBulkSetNote,
  onBulkDelete,
  onEditTransaction,
  onAddTransaction,
  onOpenImport,
  onRunAutoCategorize,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [flowFilter, setFlowFilter] = useState<'all' | FlowType | 'uncategorized' | 'duplicates'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('__ALL__');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCategoryId, setBulkCategoryId] = useState<string | null>(null);
  const [bulkFlowDirection, setBulkFlowDirection] = useState<'expense' | 'income'>('expense');
  const [bulkAccountOption, setBulkAccountOption] = useState<string>('');
  const [bulkNewAccountName, setBulkNewAccountName] = useState<string>('');
  const [bulkNote, setBulkNote] = useState<string>('');
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPage(1);
  }, [search, flowFilter, categoryFilter, yearFilter, monthFilter, accountFilter, sortField, sortAsc]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const categoryDisplayNameMap = useMemo(
    () => buildCategoryDisplayNameMap(categories),
    [categories]
  );

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const tx of transactions) {
      years.add(tx.date.slice(0, 4));
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const availableAccounts = useMemo(() => {
    const accts = new Set<string>();
    for (const tx of transactions) {
      if (tx.account) accts.add(tx.account);
    }
    return Array.from(accts).sort();
  }, [transactions]);

  const uncategorizedCount = useMemo(() => {
    let count = 0;
    for (const t of transactions) {
      if (!t.categoryId) count += 1;
    }
    return count;
  }, [transactions]);

  const { duplicateIds, duplicateExtraCount } = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (let i = 0; i < transactions.length; i += 1) {
      const tx = transactions[i];
      const normalizedDesc = tx.description.toLowerCase().replace(/\s+/g, ' ').trim();
      const key = `${tx.date}|${tx.amount.toFixed(2)}|${normalizedDesc}`;
      let list = groups.get(key);
      if (!list) {
        list = [];
        groups.set(key, list);
      }
      list.push(tx.id);
    }

    const ids = new Set<string>();
    let extra = 0;
    for (const list of groups.values()) {
      if (list.length > 1) {
        extra += list.length - 1;
        for (let i = 0; i < list.length; i += 1) {
          ids.add(list[i]);
        }
      }
    }
    return { duplicateIds: ids, duplicateExtraCount: extra };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();

    // Hoist category descendant lookup outside the 14k+ filter loop
    const targetCategoryIds =
      categoryFilter !== '__ALL__' && categoryFilter !== ''
        ? expandCategoryIdsWithDescendants([categoryFilter], categories)
        : null;

    const list: Transaction[] = [];
    for (let i = 0; i < transactions.length; i += 1) {
      const tx = transactions[i];

      if (yearFilter !== 'all' && !tx.date.startsWith(yearFilter)) continue;
      if (monthFilter !== 'all') {
        const m = Number(tx.date.slice(5, 7)) - 1;
        if (String(m) !== monthFilter) continue;
      }
      if (accountFilter !== 'all' && tx.account !== accountFilter) continue;

      const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
      if (flowFilter === 'uncategorized') {
        if (tx.categoryId !== null) continue;
      } else if (flowFilter === 'duplicates') {
        if (!duplicateIds.has(tx.id)) continue;
      } else if (flowFilter === 'income') {
        if (cat ? cat.type !== 'income' : tx.amount <= 0) continue;
      } else if (flowFilter === 'expense') {
        if (cat ? cat.type !== 'expense' : tx.amount >= 0) continue;
      } else if (flowFilter === 'excluded') {
        if (!cat || cat.type !== 'excluded') continue;
      }

      if (categoryFilter === '') {
        if (tx.categoryId !== null) continue;
      } else if (targetCategoryIds) {
        if (!tx.categoryId || !targetCategoryIds.has(tx.categoryId)) continue;
      }

      if (q) {
        const catName = tx.categoryId
          ? categoryDisplayNameMap.get(tx.categoryId) ?? 'Uncategorized'
          : 'Uncategorized';
        const matchDesc = tx.description.toLowerCase().includes(q);
        const matchAcct = tx.account.toLowerCase().includes(q);
        const matchNotes = tx.notes ? tx.notes.toLowerCase().includes(q) : false;
        const matchCat = catName.toLowerCase().includes(q);
        if (!matchDesc && !matchAcct && !matchNotes && !matchCat) continue;
      }

      list.push(tx);
    }

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        cmp = a.date.localeCompare(b.date);
        if (cmp === 0) {
          cmp = a.description.localeCompare(b.description) || a.amount - b.amount;
        }
      } else if (sortField === 'description') {
        cmp = a.description.localeCompare(b.description);
      } else if (sortField === 'amount') {
        cmp = a.amount - b.amount;
      } else if (sortField === 'category') {
        const catA = a.categoryId
          ? categoryDisplayNameMap.get(a.categoryId) ?? 'Uncategorized'
          : 'Uncategorized';
        const catB = b.categoryId
          ? categoryDisplayNameMap.get(b.categoryId) ?? 'Uncategorized'
          : 'Uncategorized';
        cmp = catA.localeCompare(catB);
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [
    transactions,
    search,
    yearFilter,
    monthFilter,
    accountFilter,
    flowFilter,
    categoryFilter,
    sortField,
    sortAsc,
    categories,
    categoryMap,
    categoryDisplayNameMap,
    duplicateIds,
  ]);

  const filteredNetTotal = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < filteredTransactions.length; i += 1) {
      sum += filteredTransactions[i].amount;
    }
    return sum;
  }, [filteredTransactions]);

  const hasActiveFilters =
    search.trim() !== '' ||
    flowFilter !== 'all' ||
    categoryFilter !== '__ALL__' ||
    yearFilter !== 'all' ||
    monthFilter !== 'all' ||
    accountFilter !== 'all';

  const filterSummary = useMemo(() => {
    if (!hasActiveFilters) return 'All transactions';
    const parts: string[] = [];
    if (search.trim()) parts.push(`"${search.trim()}"`);
    if (yearFilter !== 'all') parts.push(yearFilter);
    if (monthFilter !== 'all') {
      const idx = Number(monthFilter);
      if (!Number.isNaN(idx) && FULL_MONTH_NAMES[idx]) {
        parts.push(FULL_MONTH_NAMES[idx]);
      }
    }
    if (accountFilter !== 'all') parts.push(accountFilter);
    if (categoryFilter !== '__ALL__') {
      parts.push(
        categoryFilter === ''
          ? 'Uncategorized'
          : categoryDisplayNameMap.get(categoryFilter) ?? 'Category'
      );
    }
    if (flowFilter !== 'all') {
      const flowLabels: Record<string, string> = {
        expense: 'Expenses',
        income: 'Income',
        uncategorized: 'Uncategorized',
        duplicates: 'Duplicates',
        excluded: 'Excluded',
      };
      parts.push(flowLabels[flowFilter] ?? flowFilter);
    }
    return parts.join(' · ');
  }, [
    hasActiveFilters,
    search,
    yearFilter,
    monthFilter,
    accountFilter,
    categoryFilter,
    categoryDisplayNameMap,
    flowFilter,
  ]);

  const handleResetFilters = () => {
    setSearch('');
    setFlowFilter('all');
    setCategoryFilter('__ALL__');
    setYearFilter('all');
    setMonthFilter('all');
    setAccountFilter('all');
  };

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const displayedSlice = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTransactions.slice(start, start + PAGE_SIZE);
  }, [filteredTransactions, safePage]);

  const allPageSelected =
    displayedSlice.length > 0 && displayedSlice.every((t) => selectedIds.has(t.id));

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(field === 'description' || field === 'category');
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const t of displayedSlice) next.delete(t.id);
      } else {
        for (const t of displayedSlice) next.add(t.id);
      }
      return next;
    });
  };

  const selectAllMatching = () => {
    setSelectedIds(new Set(filteredTransactions.map((t) => t.id)));
  };

  const buildExportRows = (): Array<Array<string | number>> => {
    const rows: Array<Array<string | number>> = [
      ['Date', 'Description', 'Account', 'Category', 'Type', 'Amount', 'Currency', 'Notes'],
    ];
    for (let i = 0; i < filteredTransactions.length; i += 1) {
      const tx = filteredTransactions[i];
      const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
      const categoryLabel = tx.categoryId
        ? categoryDisplayNameMap.get(tx.categoryId) ?? 'Uncategorized'
        : 'Uncategorized';
      const flowLabel = cat
        ? cat.type === 'income'
          ? 'Income'
          : cat.type === 'excluded'
          ? 'Excluded'
          : 'Expense'
        : tx.amount >= 0
        ? 'Income'
        : 'Expense';
      rows.push([
        tx.date,
        tx.description,
        tx.account,
        categoryLabel,
        flowLabel,
        Number(tx.amount.toFixed(2)),
        currency,
        tx.notes ?? '',
      ]);
    }
    return rows;
  };

  const handleExportFormat = (format: 'csv' | 'xlsx') => {
    setExportMenuOpen(false);
    if (filteredTransactions.length === 0) return;
    const rows = buildExportRows();
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (format === 'csv') {
      downloadCsvRows(rows, `clear-cashflow-transactions-${dateStamp}.csv`);
    } else {
      downloadXlsxRows(rows, `clear-cashflow-transactions-${dateStamp}.xlsx`, 'Transactions');
    }
  };

  return (
    <div className="space-y-3">
      {/* Toolbar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50 tracking-tight">
            Transactions
          </h1>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {filteredTransactions.length.toLocaleString()} matching
          </span>
          <span className="text-xs text-slate-400">·</span>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Net {formatCurrency(filteredNetTotal, currency, { showPlus: true })}
          </span>
          {uncategorizedCount > 0 && (
            <>
              <span className="text-xs text-slate-400">·</span>
              <button
                type="button"
                onClick={() => {
                  setFlowFilter('uncategorized');
                  setIsFilterExpanded(true);
                }}
                className="text-xs text-orange-600 dark:text-orange-400 font-semibold hover:underline cursor-pointer"
              >
                {uncategorizedCount.toLocaleString()} uncategorized
              </button>
            </>
          )}
          {duplicateExtraCount > 0 && (
            <>
              <span className="text-xs text-slate-400">·</span>
              <button
                type="button"
                onClick={() => {
                  setFlowFilter('duplicates');
                  setIsFilterExpanded(true);
                }}
                className="text-xs text-red-600 dark:text-red-400 font-medium hover:underline cursor-pointer"
              >
                {duplicateExtraCount.toLocaleString()} duplicate{duplicateExtraCount === 1 ? '' : 's'}
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {uncategorizedCount > 0 && (
            <button
              type="button"
              onClick={onRunAutoCategorize}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto-Categorize
            </button>
          )}
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              disabled={filteredTransactions.length === 0}
              onClick={() => setExportMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={exportMenuOpen}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>
            {exportMenuOpen && (
              <div
                role="menu"
                aria-label="Export transactions"
                className="absolute right-0 mt-1.5 w-44 bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg py-1 z-30"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportFormat('csv')}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Export CSV (.csv)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportFormat('xlsx')}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Export Excel (.xlsx)</span>
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenImport}
            className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileInput className="w-3.5 h-3.5" />
            Import CSV / QFX / XHB
          </button>
          <button
            type="button"
            onClick={onAddTransaction}
            className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Collapsible Filters matching Reports Filter style */}
      <div className="bg-slate-50/60 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {/* Collapsible Header Bar */}
        <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsFilterExpanded((prev) => !prev)}
            aria-expanded={isFilterExpanded}
            className="inline-flex items-center gap-2 text-left group cursor-pointer min-w-0"
          >
            <span className="w-6 h-6 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center group-hover:bg-slate-100 dark:group-hover:bg-slate-700 transition-colors shrink-0">
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 shrink-0">
              Filters
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate max-w-[240px] sm:max-w-md">
              {filterSummary}
            </span>
            <span className="text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors shrink-0">
              {isFilterExpanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-2 py-1 rounded-lg text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}

            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
              {hasActiveFilters
                ? `${filteredTransactions.length.toLocaleString()} of ${transactions.length.toLocaleString()}`
                : `${transactions.length.toLocaleString()} transaction${transactions.length === 1 ? '' : 's'}`}
            </span>
          </div>
        </div>

        {/* Expandable Filter Content */}
        {isFilterExpanded && (
          <div className="px-3 pb-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5 bg-white dark:bg-[#161D22]">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
              <div className="md:col-span-5 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search description, merchant, account, or notes…"
                  className="w-full min-h-[36px] pl-8.5 pr-3 py-1.5 bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
              </div>

              <div className="md:col-span-7 flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="Filter by year"
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <option value="all">All years</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>

                <select
                  aria-label="Filter by month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <option value="all">All months</option>
                  {FULL_MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={String(idx)}>{m}</option>
                  ))}
                </select>

                <select
                  aria-label="Filter by account"
                  value={accountFilter}
                  onChange={(e) => setAccountFilter(e.target.value)}
                  className="min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[160px]"
                >
                  <option value="all">All accounts</option>
                  {availableAccounts.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>

                <CategorySelect
                  categories={categories}
                  value={categoryFilter}
                  onChange={(val) => setCategoryFilter(val === null ? '' : val)}
                  includeAllOption
                  allLabel="All categories"
                  className="min-h-[36px] text-xs py-1.5 bg-slate-50 dark:bg-[#1B2329] max-w-[190px]"
                  ariaLabel="Filter by category"
                />
              </div>
            </div>

            {/* Segmented Flow Filter + Mobile Sort */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg overflow-x-auto max-w-full">
                {(
                  [
                    ['all', 'All'],
                    ['expense', 'Expenses'],
                    ['income', 'Income'],
                    ['uncategorized', 'Uncategorized'],
                    ['duplicates', 'Duplicates'],
                    ['excluded', 'Excluded'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setFlowFilter(val)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      flowFilter === val
                        ? 'bg-white dark:bg-[#1B2329] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Mobile sort selector */}
              <div className="flex lg:hidden items-center gap-1.5 text-xs">
                <ArrowDownUp className="w-3.5 h-3.5 text-slate-400" />
                <select
                  aria-label="Sort transactions"
                  value={`${sortField}:${sortAsc ? 'asc' : 'desc'}`}
                  onChange={(e) => {
                    const [f, dir] = e.target.value.split(':') as [SortField, 'asc' | 'desc'];
                    setSortField(f);
                    setSortAsc(dir === 'asc');
                  }}
                  className="bg-transparent text-slate-700 dark:text-slate-300 font-medium py-1"
                >
                  <option value="date:desc">Newest first</option>
                  <option value="date:asc">Oldest first</option>
                  <option value="amount:asc">Amount (lowest)</option>
                  <option value="amount:desc">Amount (highest)</option>
                  <option value="description:asc">Description (A–Z)</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 rounded-2xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                {selectedIds.size.toLocaleString()} selected
              </span>
              {selectedIds.size < filteredTransactions.length && (
                <button
                  type="button"
                  onClick={selectAllMatching}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Select all {filteredTransactions.length.toLocaleString()} matching
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onBulkDelete(Array.from(selectedIds));
                  setSelectedIds(new Set());
                }}
                className="min-h-[32px] px-2.5 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="min-h-[32px] text-xs font-medium text-slate-600 dark:text-slate-400 hover:underline px-2"
              >
                Clear selection
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 pt-2.5 border-t border-blue-200/70 dark:border-blue-800/70">
            {/* Bulk Category */}
            <div className="space-y-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-blue-900/70 dark:text-blue-200/70">
                Category
              </span>
              <div className="flex items-center gap-1.5">
                <CategorySelect
                  categories={categories}
                  value={bulkCategoryId}
                  onChange={setBulkCategoryId}
                  className="text-xs py-1.5 min-h-[36px] flex-1 min-w-0"
                  ariaLabel="Bulk assign category"
                />
                <button
                  type="button"
                  onClick={() => onBulkCategorize(Array.from(selectedIds), bulkCategoryId)}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  Apply
                </button>
              </div>
            </div>

            {/* Bulk Income / Expense */}
            <div className="space-y-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-blue-900/70 dark:text-blue-200/70">
                Income or Expense
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Bulk assign income or expense"
                  value={bulkFlowDirection}
                  onChange={(e) =>
                    setBulkFlowDirection(e.target.value as 'expense' | 'income')
                  }
                  className="flex-1 min-w-0 min-h-[36px] bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                >
                  <option value="expense">Expense (-)</option>
                  <option value="income">Income (+)</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    onBulkSetFlow(Array.from(selectedIds), bulkFlowDirection)
                  }
                  className="min-h-[36px] px-3 rounded-xl text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  Apply
                </button>
              </div>
            </div>

            {/* Bulk Account */}
            <div className="space-y-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-blue-900/70 dark:text-blue-200/70">
                Account
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Bulk assign account"
                  value={bulkAccountOption}
                  onChange={(e) => setBulkAccountOption(e.target.value)}
                  className="flex-1 min-w-0 min-h-[36px] bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                >
                  <option value="">Select account…</option>
                  {(accounts.length > 0 ? accounts : availableAccounts).map((acct) => (
                    <option key={acct} value={acct}>
                      {acct}
                    </option>
                  ))}
                  <option value="__new__">+ New account…</option>
                </select>
                <button
                  type="button"
                  disabled={
                    bulkAccountOption === '__new__'
                      ? bulkNewAccountName.trim().length === 0
                      : bulkAccountOption.trim().length === 0
                  }
                  onClick={() => {
                    const resolved =
                      bulkAccountOption === '__new__'
                        ? bulkNewAccountName.trim()
                        : bulkAccountOption.trim();
                    if (!resolved) return;
                    onBulkSetAccount(Array.from(selectedIds), resolved);
                  }}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Apply
                </button>
              </div>
              {bulkAccountOption === '__new__' && (
                <input
                  type="text"
                  value={bulkNewAccountName}
                  onChange={(e) => setBulkNewAccountName(e.target.value)}
                  placeholder="Enter new account name"
                  aria-label="New bulk account name"
                  className="w-full min-h-[34px] bg-white dark:bg-[#1B2329] border border-blue-400 dark:border-blue-600 rounded-xl px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
              )}
            </div>

            {/* Bulk Note */}
            <div className="space-y-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-blue-900/70 dark:text-blue-200/70">
                Note
              </span>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onBulkSetNote(Array.from(selectedIds), bulkNote);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={bulkNote}
                  onChange={(e) => setBulkNote(e.target.value)}
                  placeholder="Note (blank clears)..."
                  aria-label="Bulk assign note"
                  className="flex-1 min-w-0 min-h-[36px] bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
                <button
                  type="submit"
                  className="min-h-[36px] px-3 rounded-xl text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  Apply
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {transactions.length === 0 ? (
        <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-4">
          <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100">
            No transactions yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Import a WealthSimple CSV, HomeBank (.xhb), or bank QFX statement to automatically categorize your cashflow and populate your annual report.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenImport}
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-2 transition-colors"
            >
              <FileInput className="w-4 h-4" />
              Import Statement
            </button>
            <button
              type="button"
              onClick={onAddTransaction}
              className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Add Manually
            </button>
          </div>
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No transactions match your current filters
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFlowFilter('all');
              setCategoryFilter('__ALL__');
              setYearFilter('all');
              setMonthFilter('all');
              setAccountFilter('all');
            }}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Data Table */}
          <div className="hidden lg:block bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-2 pl-3 pr-1.5 w-9">
                      <button
                        type="button"
                        onClick={toggleSelectPage}
                        aria-label="Select all transactions on this page"
                        className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {allPageSelected ? (
                          <CheckSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="py-2 px-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('date')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                      >
                        Date
                        <ArrowDownUp className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2 px-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('description')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                      >
                        Description
                        <ArrowDownUp className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2 px-2.5">Account</th>
                    <th className="py-2 px-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('category')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                      >
                        Category
                        <ArrowDownUp className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2 pl-2.5 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('amount')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                      >
                        Amount
                        <ArrowDownUp className="w-3 h-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {displayedSlice.map((tx) => {
                    const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
                    const isExcluded = cat?.type === 'excluded';
                    return (
                      <tr
                        key={tx.id}
                        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors ${
                          isExcluded ? 'opacity-65' : ''
                        }`}
                      >
                        <td className="py-1.5 pl-3 pr-1.5">
                          <button
                            type="button"
                            onClick={() => toggleSelect(tx.id)}
                            aria-label={`Select ${tx.description}`}
                            className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            {selectedIds.has(tx.id) ? (
                              <CheckSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                        <td className="py-1.5 px-2.5 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {tx.date}
                        </td>
                        <td className="py-1.5 px-2.5 max-w-[340px]">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="text-left group w-full"
                          >
                            <p className="font-medium text-sm text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                              {tx.description}
                            </p>
                            {tx.notes && (
                              <p className="text-[11px] text-slate-400 truncate">{tx.notes}</p>
                            )}
                          </button>
                        </td>
                        <td className="py-1.5 px-2.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {tx.account}
                        </td>
                        <td className="py-1.5 px-2.5">
                          <CategorySelect
                            categories={categories}
                            value={tx.categoryId}
                            onChange={(catId) => onQuickCategorize(tx.id, catId)}
                            highlightUncategorized={true}
                            className="text-xs py-1 max-w-[220px]"
                            ariaLabel={`Category for ${tx.description}`}
                          />
                        </td>
                        <td
                          className={`py-1.5 pl-2.5 pr-4 text-right font-mono tabular-nums text-sm font-semibold whitespace-nowrap ${
                            isExcluded
                              ? 'text-slate-500 line-through'
                              : tx.amount > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {formatCurrency(tx.amount, currency, { showPlus: true })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Touch List */}
          <div className="lg:hidden bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {displayedSlice.map((tx) => {
              const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
              const isExcluded = cat?.type === 'excluded';
              const isSelected = selectedIds.has(tx.id);
              const catLabel = tx.categoryId
                ? categoryDisplayNameMap.get(tx.categoryId) ?? 'Uncategorized'
                : 'Uncategorized';
              return (
                <div
                  key={tx.id}
                  className={`px-3 py-2 flex items-center justify-between gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/50 transition-colors ${
                    isSelected ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSelect(tx.id)}
                    aria-label={`Select ${tx.description}`}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="min-w-0 flex-1 text-left py-0.5"
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {tx.description}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono tabular-nums">{tx.date}</span>
                      <span>·</span>
                      <span
                        className={
                          !tx.categoryId
                            ? 'text-orange-600 dark:text-orange-400 font-semibold'
                            : ''
                        }
                      >
                        {catLabel}
                      </span>
                      <span>·</span>
                      <span>{tx.account}</span>
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className={`font-mono tabular-nums text-sm font-semibold whitespace-nowrap py-1.5 pl-2 ${
                      isExcluded
                        ? 'text-slate-400 line-through'
                        : tx.amount > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {formatCurrency(tx.amount, currency, { showPlus: true })}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Pagination Footer */}
          <PaginationControls
            page={safePage}
            totalPages={totalPages}
            pageSize={PAGE_SIZE}
            totalItems={filteredTransactions.length}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
