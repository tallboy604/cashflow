import { Category, DrillDownContext, Transaction } from '../types/finance';
import { getCurrencySymbol } from '../utils/chartHelpers';
import { formatCurrency } from '../utils/defaults';

interface OverviewLargestTransactionsProps {
  activeYear: number;
  activePeriodLabel: string;
  selectedMonthsArray: number[];
  currency: string;
  minAmountInput: string;
  onChangeMinAmountInput: (value: string) => void;
  minLargeThreshold: number;
  includeExcludedLarge: boolean;
  onChangeIncludeExcludedLarge: (checked: boolean) => void;
  topIncomeTransactions: Transaction[];
  topExpenseTransactions: Transaction[];
  categoryMap: Map<string, Category>;
  categoryDisplayNames: Map<string, string>;
  onDrillDown: (context: DrillDownContext) => void;
  onEditTransaction?: (tx: Transaction) => void;
}

export function OverviewLargestTransactions({
  activeYear,
  activePeriodLabel,
  selectedMonthsArray,
  currency,
  minAmountInput,
  onChangeMinAmountInput,
  minLargeThreshold,
  includeExcludedLarge,
  onChangeIncludeExcludedLarge,
  topIncomeTransactions,
  topExpenseTransactions,
  categoryMap,
  categoryDisplayNames,
  onDrillDown,
  onEditTransaction,
}: OverviewLargestTransactionsProps) {
  const currencySymbol = getCurrencySymbol(currency);
  const fmt = (amount: number, showPlus = false) =>
    formatCurrency(amount, currency, { wholeDollars: true, showPlus });

  const groups = [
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
  ] as const;

  return (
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
                onChange={(e) => onChangeMinAmountInput(e.target.value)}
                aria-label="Minimum transaction amount threshold"
                className="w-24 min-h-[32px] pl-6 pr-2 py-1 bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
            </div>
            {minLargeThreshold !== 500 && (
              <button
                type="button"
                onClick={() => onChangeMinAmountInput('500')}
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
              onChange={(e) => onChangeIncludeExcludedLarge(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
            />
            <span>Include excluded</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
        {groups.map((group) => (
          <div
            key={group.key}
            className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
          >
            <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <h3 className="font-display font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                {group.title}
              </h3>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {group.rows.length.toLocaleString()} transaction
                {group.rows.length === 1 ? '' : 's'}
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
                                    flowType: !tx.categoryId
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
  );
}
