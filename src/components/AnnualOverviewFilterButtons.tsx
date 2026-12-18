import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Category } from '../types/finance';
import { FULL_MONTH_NAMES, MONTH_NAMES } from '../utils/defaults';
import {
  CategoryFilterTree,
  filterButtonClass,
  getFilterCategoryIds,
  UNCATEGORIZED_FILTER_ID,
} from './CategoryFilterTree';

export { UNCATEGORIZED_FILTER_ID };

interface AnnualOverviewFilterButtonsProps {
  categories: Category[];
  selectedCategoryIds: Set<string>;
  onChangeCategoryIds: (next: Set<string>) => void;
  selectedMonths: Set<number>;
  onChangeMonths: (next: Set<number>) => void;
  transactionCount: number;
  hasExcludedInFilter: boolean;
}

const ALL_MONTH_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

export function AnnualOverviewFilterButtons({
  categories,
  selectedCategoryIds,
  onChangeCategoryIds,
  selectedMonths,
  onChangeMonths,
  transactionCount,
  hasExcludedInFilter,
}: AnnualOverviewFilterButtonsProps) {
  // Collapsible filter panel (collapsed by default)
  const [isExpanded, setIsExpanded] = useState(false);

  const allCategoryIds = useMemo(
    () => getFilterCategoryIds(categories, { includeExcluded: true, includeUncategorized: true }),
    [categories]
  );

  const totalCategoryCount = allCategoryIds.size;
  const selectedCategoryCount = useMemo(() => {
    let count = 0;
    for (const id of allCategoryIds) {
      if (selectedCategoryIds.has(id)) count += 1;
    }
    return count;
  }, [allCategoryIds, selectedCategoryIds]);

  const isAllMonthsSelected = selectedMonths.size === 12;
  const isAllCategoriesSelected = selectedCategoryCount >= totalCategoryCount;
  const hasActiveFilters = !isAllMonthsSelected || !isAllCategoriesSelected;

  const toggleMonth = (mIdx: number) => {
    const next = new Set(selectedMonths);
    if (next.has(mIdx)) {
      next.delete(mIdx);
    } else {
      next.add(mIdx);
    }
    onChangeMonths(next);
  };

  const selectAllMonths = () => onChangeMonths(new Set(ALL_MONTH_INDICES));
  const clearAllMonths = () => onChangeMonths(new Set());

  const resetAllFilters = () => {
    onChangeMonths(new Set(ALL_MONTH_INDICES));
    onChangeCategoryIds(new Set(allCategoryIds));
  };

  const summaryParts: string[] = [];
  if (isAllMonthsSelected && isAllCategoriesSelected) {
    summaryParts.push('All 12 months · All categories');
  } else {
    summaryParts.push(`${selectedMonths.size}/12 months`);
    summaryParts.push(`${selectedCategoryCount}/${totalCategoryCount} categories`);
  }

  return (
    <div className="bg-slate-50/60 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      {/* Collapsible Header Bar */}
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className="inline-flex items-center gap-2 text-left group cursor-pointer"
        >
          <span className="w-6 h-6 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center group-hover:bg-slate-100 dark:group-hover:bg-slate-700 transition-colors">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Filters
          </span>
          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {summaryParts.join(' · ')}
          </span>
          <span className="text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors">
            {isExpanded ? (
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
              onClick={resetAllFilters}
              className="px-2 py-1 rounded-lg text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}

          {hasExcludedInFilter && (
            <span className="text-[11px] text-amber-700 dark:text-amber-400 hidden sm:inline">
              Excluded categories omitted from cashflow sums
            </span>
          )}

          <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
            {transactionCount.toLocaleString()} transaction{transactionCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Expandable Filter Content */}
      {isExpanded && (
        <div className="px-3 pb-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-3 bg-white dark:bg-[#161D22]">
          {/* Month Filter Section */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Months
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  ({selectedMonths.size}/12 selected)
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={selectAllMonths}
                  className="px-2 py-0.5 rounded text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline transition-colors cursor-pointer"
                >
                  All
                </button>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <button
                  type="button"
                  onClick={clearAllMonths}
                  className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:underline transition-colors cursor-pointer"
                >
                  None
                </button>
              </div>
            </div>

            {/* 12 Month Buttons (YoY Comparison active blue/slate style) */}
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-1.5">
              {MONTH_NAMES.map((mLabel, mIdx) => {
                const isSelected = selectedMonths.has(mIdx);
                return (
                  <button
                    key={mLabel}
                    type="button"
                    onClick={() => toggleMonth(mIdx)}
                    title={`${FULL_MONTH_NAMES[mIdx]} (${isSelected ? 'Selected' : 'Unselected'})`}
                    className={`${filterButtonClass(isSelected ? 'selected' : 'unselected')} font-mono tabular-nums text-center`}
                  >
                    {isSelected ? `✓ ${mLabel}` : `+ ${mLabel}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category Tree Filter Section */}
          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
            <CategoryFilterTree
              categories={categories}
              selectedCategoryIds={selectedCategoryIds}
              onChangeCategoryIds={onChangeCategoryIds}
              includeExcluded={true}
              includeUncategorized={true}
            />
          </div>
        </div>
      )}
    </div>
  );
}
