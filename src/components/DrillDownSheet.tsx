import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Pencil, X } from 'lucide-react';
import { Category, DrillDownContext, Transaction } from '../types/finance';
import { buildCategoryDisplayNameMap } from '../utils/categories';
import { formatCurrency } from '../utils/defaults';
import { CategorySelect } from './CategorySelect';
import { PaginationControls } from './PaginationControls';

interface DrillDownSheetProps {
  context: DrillDownContext | null;
  transactions: Transaction[];
  categories: Category[];
  currency: string;
  onClose: () => void;
  onQuickCategorize: (txId: string, categoryId: string | null) => void;
  onEditTransaction: (tx: Transaction) => void;
}

export type DrillDownSortOrder =
  | 'amount:desc'
  | 'amount:asc'
  | 'date:desc'
  | 'date:asc'
  | 'description:asc'
  | 'description:desc';

function compareDrillDownTransactions(
  a: Transaction,
  b: Transaction,
  order: DrillDownSortOrder
): number {
  switch (order) {
    case 'amount:desc': {
      // Primary: largest magnitude first; tie-breakers: positive before negative, then newest date
      const diff = Math.abs(b.amount) - Math.abs(a.amount);
      if (Math.abs(diff) > 0.0001) return diff;
      if (b.amount !== a.amount) return b.amount - a.amount;
      return b.date.localeCompare(a.date);
    }
    case 'amount:asc': {
      // Primary: smallest magnitude first; tie-breakers: oldest date
      const diff = Math.abs(a.amount) - Math.abs(b.amount);
      if (Math.abs(diff) > 0.0001) return diff;
      if (a.amount !== b.amount) return a.amount - b.amount;
      return b.date.localeCompare(a.date);
    }
    case 'date:desc': {
      const cmp = b.date.localeCompare(a.date);
      if (cmp !== 0) return cmp;
      return Math.abs(b.amount) - Math.abs(a.amount);
    }
    case 'date:asc': {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return cmp;
      return Math.abs(b.amount) - Math.abs(a.amount);
    }
    case 'description:asc': {
      const cmp = a.description.localeCompare(b.description);
      if (cmp !== 0) return cmp;
      return b.date.localeCompare(a.date);
    }
    case 'description:desc': {
      const cmp = b.description.localeCompare(a.description);
      if (cmp !== 0) return cmp;
      return b.date.localeCompare(a.date);
    }
    default:
      return 0;
  }
}

const PAGE_SIZE = 50;

export function DrillDownSheet({
  context,
  transactions,
  categories,
  currency,
  onClose,
  onQuickCategorize,
  onEditTransaction,
}: DrillDownSheetProps) {
  const [sortOrder, setSortOrder] = useState<DrillDownSortOrder>('amount:desc');
  const [editingCategoryTxId, setEditingCategoryTxId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
    setSortOrder('amount:desc');
    setEditingCategoryTxId(null);
  }, [context]);

  const categoryNameMap = useMemo(
    () => buildCategoryDisplayNameMap(categories),
    [categories]
  );

  const total = useMemo(
    () => transactions.reduce((sum, tx) => sum + tx.amount, 0),
    [transactions]
  );

  const sortedTransactions = useMemo(() => {
    return [...transactions].sort((a, b) => compareDrillDownTransactions(a, b, sortOrder));
  }, [transactions, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(sortedTransactions.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const displayedSlice = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return sortedTransactions.slice(start, start + PAGE_SIZE);
  }, [sortedTransactions, safePage]);

  if (!context) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drilldown-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl h-full bg-white dark:bg-[#161D22] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3
              id="drilldown-title"
              className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 truncate"
            >
              {context.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
              <span>{context.subtitle}</span>
              <span>·</span>
              <span className="font-mono font-medium">{transactions.length.toLocaleString()} transaction(s)</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drill-down"
            className="min-w-[38px] min-h-[38px] -mr-1 -mt-0.5 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary & Sort strip */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Net Total:</span>
            <span
              className={`font-mono tabular-nums text-sm font-semibold ${
                total > 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {formatCurrency(total, currency, { showPlus: true })}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ArrowDownUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <label
              htmlFor="drilldown-sort"
              className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap"
            >
              Sort:
            </label>
            <select
              id="drilldown-sort"
              aria-label="Sort drilldown transactions"
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as DrillDownSortOrder);
                setPage(1);
              }}
              className="text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              <option value="amount:desc">Amount (highest)</option>
              <option value="amount:asc">Amount (lowest)</option>
              <option value="date:desc">Newest first</option>
              <option value="date:asc">Oldest first</option>
              <option value="description:asc">Description (A–Z)</option>
              <option value="description:desc">Description (Z–A)</option>
            </select>
          </div>
        </div>

        {/* Transaction rows */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 thin-scrollbar">
          {sortedTransactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No transactions match this selection.
            </div>
          ) : (
            displayedSlice.map((tx) => (
              <div
                key={tx.id}
                className="px-4 py-2 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {tx.description}
                    </p>
                    {tx.notes && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 italic break-words mt-0.5">
                        {tx.notes}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="font-mono tabular-nums">{tx.date}</span>
                      <span>·</span>
                      <span className="text-blue-700 dark:text-blue-300 font-medium">{tx.account}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`font-mono tabular-nums text-sm font-semibold ${
                        tx.amount > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatCurrency(tx.amount, currency, { showPlus: true })}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label={`Edit ${tx.description}`}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div>
                  {editingCategoryTxId === tx.id ? (
                    <div
                      className="flex items-center gap-1.5 min-h-[26px]"
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          setEditingCategoryTxId(null);
                        }
                      }}
                    >
                      <CategorySelect
                        categories={categories}
                        value={tx.categoryId}
                        autoFocus
                        onChange={(catId) => {
                          onQuickCategorize(tx.id, catId);
                          setEditingCategoryTxId(null);
                        }}
                        highlightUncategorized
                        className="text-xs py-1 max-w-[240px]"
                        ariaLabel={`Recategorize ${tx.description}`}
                      />
                      <button
                        type="button"
                        onClick={() => setEditingCategoryTxId(null)}
                        aria-label="Cancel editing category"
                        title="Close"
                        className="min-w-[26px] min-h-[26px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 min-h-[26px]">
                      <button
                        type="button"
                        onClick={() => setEditingCategoryTxId(tx.id)}
                        className="group inline-flex items-center gap-1.5 text-left rounded-md px-1 py-0.5 -mx-1 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                        title="Click to change category"
                        aria-label={`Category: ${
                          tx.categoryId
                            ? categoryNameMap.get(tx.categoryId) ?? 'Uncategorized'
                            : 'Uncategorized'
                        }. Click to change`}
                      >
                        <span
                          className={`text-xs truncate max-w-[260px] sm:max-w-[320px] ${
                            tx.categoryId
                              ? 'text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-100 font-medium'
                              : 'text-amber-600 dark:text-amber-400 font-medium italic'
                          }`}
                        >
                          {tx.categoryId
                            ? categoryNameMap.get(tx.categoryId) ?? 'Uncategorized'
                            : 'Uncategorized'}
                        </span>
                        <span className="inline-flex items-center text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          <Pencil className="w-3 h-3" />
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination Footer */}
        <PaginationControls
          page={safePage}
          totalPages={totalPages}
          pageSize={PAGE_SIZE}
          totalItems={transactions.length}
          onPageChange={setPage}
          variant="sheetFooter"
        />
      </div>
    </div>
  );
}
