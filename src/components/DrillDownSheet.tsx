import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, X } from 'lucide-react';
import { Category, DrillDownContext, Transaction } from '../types/finance';
import { formatCurrency, getCategoryDisplayName } from '../utils/defaults';
import { CategorySelect } from './CategorySelect';

interface DrillDownSheetProps {
  context: DrillDownContext | null;
  transactions: Transaction[];
  categories: Category[];
  currency: string;
  onClose: () => void;
  onQuickCategorize: (txId: string, categoryId: string | null) => void;
  onEditTransaction: (tx: Transaction) => void;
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
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [context]);

  const total = useMemo(
    () => transactions.reduce((sum, tx) => sum + tx.amount, 0),
    [transactions]
  );

  const totalPages = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const displayedSlice = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return transactions.slice(start, start + PAGE_SIZE);
  }, [transactions, safePage]);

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

        {/* Summary strip */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Net Total for Selection
          </span>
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

        {/* Transaction rows */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 thin-scrollbar">
          {transactions.length === 0 ? (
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
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono tabular-nums">{tx.date}</span>
                      <span>·</span>
                      <span className="text-blue-700 dark:text-blue-300 font-medium">{tx.account}</span>
                      <span>·</span>
                      <span
                        className={
                          !tx.categoryId
                            ? 'text-orange-600 dark:text-orange-400 font-semibold'
                            : undefined
                        }
                      >
                        {getCategoryDisplayName(tx.categoryId, categories)}
                      </span>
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
                <div className="flex items-center justify-between gap-2">
                  <CategorySelect
                    categories={categories}
                    value={tx.categoryId}
                    onChange={(catId) => onQuickCategorize(tx.id, catId)}
                    highlightUncategorized
                    className="text-xs py-1 max-w-[240px]"
                    ariaLabel={`Recategorize ${tx.description}`}
                  />
                  {tx.notes && (
                    <span className="text-[11px] text-slate-400 truncate max-w-[180px]">
                      {tx.notes}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 shrink-0">
            <span className="font-mono text-xs">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, transactions.length).toLocaleString()} of{' '}
              {transactions.length.toLocaleString()}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161D22] text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-100"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 font-mono font-medium text-slate-800 dark:text-slate-200">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
                className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161D22] text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-100"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
