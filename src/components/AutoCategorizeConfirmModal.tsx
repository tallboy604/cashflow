import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { CategorizationRule, Category, Transaction } from '../types/finance';
import {
  AutoCategorizeMatch,
  previewRulesOnTransactions,
} from '../utils/categorizer';
import { buildCategoryDisplayNameMap, formatCurrency } from '../utils/defaults';

interface AutoCategorizeConfirmModalProps {
  open: boolean;
  transactions: Transaction[];
  rules: CategorizationRule[];
  categories: Category[];
  currency: string;
  onClose: () => void;
  onConfirm: (updatedTransactions: Transaction[], matchedCount: number) => void;
}

interface CategoryApplySummary {
  categoryId: string;
  categoryName: string;
  flowLabel: string;
  count: number;
  totalAmount: number;
  sampleDescriptions: string[];
  ruleKeywords: string[];
}

const TX_PAGE_SIZE = 75;

export function AutoCategorizeConfirmModal({
  open,
  transactions,
  rules,
  categories,
  currency,
  onClose,
  onConfirm,
}: AutoCategorizeConfirmModalProps) {
  const [viewMode, setViewMode] = useState<'categories' | 'transactions'>('categories');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (open) {
      setViewMode('categories');
      setPage(1);
    }
  }, [open]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const categoryNames = useMemo(
    () => buildCategoryDisplayNameMap(categories),
    [categories]
  );

  const preview = useMemo(() => {
    if (!open) {
      return {
        updated: [] as Transaction[],
        matchedCount: 0,
        matches: [] as AutoCategorizeMatch[],
        uncategorizedCount: 0,
        categoryGroups: [] as CategoryApplySummary[],
      };
    }

    let uncategorizedCount = 0;
    for (let i = 0; i < transactions.length; i += 1) {
      if (transactions[i].categoryId === null) uncategorizedCount += 1;
    }

    const { updated, matchedCount, matches } = previewRulesOnTransactions(
      transactions,
      rules,
      categories,
      false
    );

    const byCategory = new Map<
      string,
      {
        count: number;
        totalAmount: number;
        sampleSet: Set<string>;
        keywordSet: Set<string>;
      }
    >();

    for (let i = 0; i < matches.length; i += 1) {
      const m = matches[i];
      let group = byCategory.get(m.newCategoryId);
      if (!group) {
        group = {
          count: 0,
          totalAmount: 0,
          sampleSet: new Set(),
          keywordSet: new Set(),
        };
        byCategory.set(m.newCategoryId, group);
      }
      group.count += 1;
      group.totalAmount += m.amount;
      if (group.sampleSet.size < 3) {
        group.sampleSet.add(m.description);
      }
      if (group.keywordSet.size < 3) {
        group.keywordSet.add(m.matchedRuleKeyword);
      }
    }

    const categoryGroups: CategoryApplySummary[] = Array.from(byCategory.entries())
      .map(([categoryId, data]) => {
        const cat = categoryMap.get(categoryId);
        const flowLabel =
          cat?.type === 'income'
            ? 'Income'
            : cat?.type === 'excluded'
            ? 'Excluded'
            : 'Expense';
        return {
          categoryId,
          categoryName: categoryNames.get(categoryId) ?? 'Unknown Category',
          flowLabel,
          count: data.count,
          totalAmount: data.totalAmount,
          sampleDescriptions: Array.from(data.sampleSet),
          ruleKeywords: Array.from(data.keywordSet),
        };
      })
      .sort((a, b) => b.count - a.count || a.categoryName.localeCompare(b.categoryName));

    return {
      updated,
      matchedCount,
      matches,
      uncategorizedCount,
      categoryGroups,
    };
  }, [open, transactions, rules, categories, categoryMap, categoryNames]);

  const totalPages = Math.max(1, Math.ceil(preview.matches.length / TX_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const displayedMatches = useMemo(() => {
    const start = (safePage - 1) * TX_PAGE_SIZE;
    return preview.matches.slice(start, start + TX_PAGE_SIZE);
  }, [preview.matches, safePage]);

  if (!open) return null;

  const remainingUncategorized = Math.max(0, preview.uncategorizedCount - preview.matchedCount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="autocat-confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="autocat-confirm-title"
                className="font-display font-semibold text-base text-slate-900 dark:text-slate-100"
              >
                Confirm Auto-Categorization
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {preview.matchedCount > 0
                  ? `${preview.matchedCount.toLocaleString()} of ${preview.uncategorizedCount.toLocaleString()} uncategorized transaction(s) matched across ${preview.categoryGroups.length} ${preview.categoryGroups.length === 1 ? 'category' : 'categories'}.`
                  : `Checked ${preview.uncategorizedCount.toLocaleString()} uncategorized transaction(s) against your active automation rules.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-w-[38px] min-h-[38px] -mr-1 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Strip & View Toggle */}
        {preview.matchedCount > 0 && (
          <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>
                Will categorize:{' '}
                <strong className="font-mono tabular-nums text-blue-700 dark:text-blue-300">
                  {preview.matchedCount.toLocaleString()}
                </strong>
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span>
                Remaining uncategorized:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {remainingUncategorized.toLocaleString()}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('categories')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'categories'
                    ? 'bg-white dark:bg-[#161D22] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                By Category ({preview.categoryGroups.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('transactions')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'transactions'
                    ? 'bg-white dark:bg-[#161D22] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Transactions ({preview.matchedCount.toLocaleString()})
              </button>
            </div>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto thin-scrollbar">
          {preview.matchedCount === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No uncategorized transactions matched your active rules
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Add or update automation rules in the Automation Rules tab, or categorize remaining entries directly in Transactions.
              </p>
            </div>
          ) : viewMode === 'categories' ? (
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#13191D] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                <tr>
                  <th className="py-2 pl-5 pr-2 text-left">Category to Apply</th>
                  <th className="py-2 px-2 text-left whitespace-nowrap">Type</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Count</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Total Amount</th>
                  <th className="py-2 pl-2 pr-5 text-left min-w-[200px]">Sample Matches</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {preview.categoryGroups.map((group) => (
                  <tr
                    key={group.categoryId}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-2.5 pl-5 pr-2 font-medium text-slate-900 dark:text-slate-100">
                      {group.categoryName}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap text-slate-500 dark:text-slate-400">
                      {group.flowLabel}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-300">
                      {group.count.toLocaleString()}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        group.totalAmount > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatCurrency(group.totalAmount, currency, { showPlus: true })}
                    </td>
                    <td className="py-2.5 pl-2 pr-5 text-slate-500 dark:text-slate-400 max-w-[260px]">
                      <p className="truncate" title={group.sampleDescriptions.join(', ')}>
                        {group.sampleDescriptions.join(' · ')}
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                        Rules: {group.ruleKeywords.join(', ')}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <>
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#13191D] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                  <tr>
                    <th className="py-2 pl-5 pr-2 text-left whitespace-nowrap">Date</th>
                    <th className="py-2 px-2 text-left min-w-[180px]">Description</th>
                    <th className="py-2 px-2 text-left whitespace-nowrap">Matched Rule</th>
                    <th className="py-2 px-2 text-left whitespace-nowrap">New Category</th>
                    <th className="py-2 pl-2 pr-5 text-right whitespace-nowrap">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {displayedMatches.map((m) => (
                    <tr
                      key={m.transactionId}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-2 pl-5 pr-2 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {m.date}
                      </td>
                      <td className="py-2 px-2 font-medium text-slate-900 dark:text-slate-100 max-w-[240px] truncate">
                        {m.description}
                      </td>
                      <td className="py-2 px-2 text-slate-500 dark:text-slate-400 max-w-[150px] truncate">
                        {m.matchedRuleKeyword}
                      </td>
                      <td className="py-2 px-2 font-medium text-blue-700 dark:text-blue-300 whitespace-nowrap">
                        {categoryNames.get(m.newCategoryId) ?? 'Unknown Category'}
                      </td>
                      <td
                        className={`py-2 pl-2 pr-5 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          m.amount > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {formatCurrency(m.amount, currency, { showPlus: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {totalPages > 1 && (
                <div className="px-5 py-2 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-mono">
                    Showing {((safePage - 1) * TX_PAGE_SIZE + 1).toLocaleString()}–
                    {Math.min(safePage * TX_PAGE_SIZE, preview.matches.length).toLocaleString()} of{' '}
                    {preview.matches.length.toLocaleString()}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous page"
                      className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161D22] disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2 font-mono font-medium">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Next page"
                      className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161D22] disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-end gap-2.5 shrink-0 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {preview.matchedCount > 0 ? 'Cancel' : 'Close'}
          </button>
          {preview.matchedCount > 0 && (
            <button
              type="button"
              onClick={() => onConfirm(preview.updated, preview.matchedCount)}
              className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Apply {preview.matchedCount.toLocaleString()} Categorization{preview.matchedCount === 1 ? '' : 's'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
