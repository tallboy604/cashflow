import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Category, FlowType } from '../types/finance';

export const UNCATEGORIZED_FILTER_ID = '__UNCATEGORIZED__';

export function filterButtonClass(
  state: 'selected' | 'partial' | 'unselected',
  compact = false
): string {
  const size = compact
    ? 'min-h-[28px] px-2 py-0.5 text-[11px] rounded-lg'
    : 'min-h-[34px] px-2.5 py-1 text-xs rounded-xl';

  if (state === 'selected') {
    return `${size} border font-medium bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-950/80 transition-colors cursor-pointer select-none`;
  }
  if (state === 'partial') {
    return `${size} border font-medium bg-blue-50/45 dark:bg-blue-950/25 border-blue-200 dark:border-blue-900 text-blue-700/80 dark:text-blue-300/80 hover:bg-blue-50/80 dark:hover:bg-blue-950/40 transition-colors cursor-pointer select-none`;
  }
  return `${size} border font-medium bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer select-none`;
}

export function getFilterCategoryIds(
  categories: Category[],
  options?: { includeExcluded?: boolean; includeUncategorized?: boolean }
): Set<string> {
  const includeExcluded = options?.includeExcluded ?? true;
  const includeUncategorized = options?.includeUncategorized ?? true;
  const ids = new Set<string>();
  for (const c of categories) {
    if (!includeExcluded && c.type === 'excluded') continue;
    ids.add(c.id);
  }
  if (includeUncategorized) {
    ids.add(UNCATEGORIZED_FILTER_ID);
  }
  return ids;
}

interface CategoryFilterTreeProps {
  categories: Category[];
  selectedCategoryIds: Set<string>;
  onChangeCategoryIds: (next: Set<string>) => void;
  includeExcluded?: boolean;
  includeUncategorized?: boolean;
}

export function CategoryFilterTree({
  categories,
  selectedCategoryIds,
  onChangeCategoryIds,
  includeExcluded = true,
  includeUncategorized = true,
}: CategoryFilterTreeProps) {
  const [collapsedBranchIds, setCollapsedBranchIds] = useState<Set<string>>(() => new Set());

  const {
    incomeParents,
    expenseParents,
    excludedParents,
    childrenByParent,
    allCategoryIds,
  } = useMemo(() => {
    const childrenMap = new Map<string, Category[]>();
    const inc: Category[] = [];
    const exp: Category[] = [];
    const exc: Category[] = [];
    const allIds = new Set<string>();

    for (const c of categories) {
      if (!includeExcluded && c.type === 'excluded') continue;
      allIds.add(c.id);
      if (c.parentId) {
        let list = childrenMap.get(c.parentId);
        if (!list) {
          list = [];
          childrenMap.set(c.parentId, list);
        }
        list.push(c);
      } else {
        if (c.type === 'income') inc.push(c);
        else if (c.type === 'expense') exp.push(c);
        else if (c.type === 'excluded' && includeExcluded) exc.push(c);
      }
    }
    if (includeUncategorized) {
      allIds.add(UNCATEGORIZED_FILTER_ID);
    }

    const byName = (a: Category, b: Category) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) ||
      a.name.localeCompare(b.name);

    inc.sort(byName);
    exp.sort(byName);
    exc.sort(byName);

    for (const [, list] of childrenMap) {
      list.sort(byName);
    }

    return {
      incomeParents: inc,
      expenseParents: exp,
      excludedParents: exc,
      childrenByParent: childrenMap,
      allCategoryIds: allIds,
    };
  }, [categories, includeExcluded, includeUncategorized]);

  const totalCategoryCount = allCategoryIds.size;
  const selectedCategoryCount = useMemo(() => {
    let count = 0;
    for (const id of allCategoryIds) {
      if (selectedCategoryIds.has(id)) count += 1;
    }
    return count;
  }, [allCategoryIds, selectedCategoryIds]);

  const getSubtreeIds = (catId: string): string[] => {
    const result = [catId];
    const children = childrenByParent.get(catId);
    if (children) {
      for (const ch of children) {
        result.push(...getSubtreeIds(ch.id));
      }
    }
    return result;
  };

  const toggleCategoryBranch = (catId: string) => {
    const subtreeIds = getSubtreeIds(catId);
    const next = new Set(selectedCategoryIds);
    const allSelected = subtreeIds.every((id) => next.has(id));
    if (allSelected) {
      for (const id of subtreeIds) next.delete(id);
    } else {
      for (const id of subtreeIds) next.add(id);
    }
    onChangeCategoryIds(next);
  };

  const toggleSingleCategory = (catId: string) => {
    const next = new Set(selectedCategoryIds);
    if (next.has(catId)) {
      next.delete(catId);
    } else {
      next.add(catId);
    }
    onChangeCategoryIds(next);
  };

  const selectAllCategories = () => onChangeCategoryIds(new Set(allCategoryIds));
  const clearAllCategories = () => onChangeCategoryIds(new Set());

  const selectAllInFlow = (flow: FlowType) => {
    const next = new Set(selectedCategoryIds);
    for (const c of categories) {
      if (c.type === flow) next.add(c.id);
    }
    onChangeCategoryIds(next);
  };

  const clearAllInFlow = (flow: FlowType) => {
    const next = new Set(selectedCategoryIds);
    for (const c of categories) {
      if (c.type === flow) next.delete(c.id);
    }
    onChangeCategoryIds(next);
  };

  const toggleBranchCollapse = (catId: string) => {
    setCollapsedBranchIds((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const renderTreeNode = (cat: Category, depth = 0) => {
    const children = childrenByParent.get(cat.id) ?? [];
    const hasChildren = children.length > 0;
    const isCollapsed = collapsedBranchIds.has(cat.id);

    const subtreeIds = hasChildren ? getSubtreeIds(cat.id) : [cat.id];
    const selectedInSubtree = subtreeIds.filter((id) => selectedCategoryIds.has(id)).length;
    const state: 'selected' | 'partial' | 'unselected' =
      selectedInSubtree === subtreeIds.length
        ? 'selected'
        : selectedInSubtree > 0
        ? 'partial'
        : 'unselected';

    return (
      <div key={cat.id} className="space-y-1">
        <div className="flex items-center gap-1">
          {hasChildren ? (
            <button
              type="button"
              onClick={() => toggleBranchCollapse(cat.id)}
              aria-label={isCollapsed ? `Expand ${cat.name}` : `Collapse ${cat.name}`}
              className="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
            >
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          ) : (
            <span className="w-5 shrink-0" />
          )}

          <button
            type="button"
            onClick={() =>
              hasChildren ? toggleCategoryBranch(cat.id) : toggleSingleCategory(cat.id)
            }
            title={
              hasChildren
                ? `${cat.name} (${selectedInSubtree}/${subtreeIds.length} selected)`
                : cat.name
            }
            className={`${filterButtonClass(state, depth > 0)} inline-flex items-center gap-1.5 text-left`}
          >
            <span className="truncate">{cat.name}</span>
            {hasChildren && (
              <span className="text-[10px] font-mono tabular-nums opacity-75 shrink-0">
                {selectedInSubtree}/{subtreeIds.length}
              </span>
            )}
          </button>
        </div>

        {hasChildren && !isCollapsed && (
          <div className="ml-2.5 pl-3 border-l border-slate-200 dark:border-slate-700/80 space-y-1">
            {children.map((child) => renderTreeNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const isUncategorizedSelected = selectedCategoryIds.has(UNCATEGORIZED_FILTER_ID);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Categories
          </span>
          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            ({selectedCategoryCount}/{totalCategoryCount} selected)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={selectAllCategories}
            className="px-2 py-0.5 rounded text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline transition-colors cursor-pointer"
          >
            All
          </button>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <button
            type="button"
            onClick={clearAllCategories}
            className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:underline transition-colors cursor-pointer"
          >
            None
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        {/* Column 1: Income Tree */}
        <div className="space-y-2 md:pr-3 md:border-r md:border-slate-100 dark:md:border-slate-800/70">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800/60">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              Income
            </span>
            {incomeParents.length > 0 && (
              <div className="flex items-center gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => selectAllInFlow('income')}
                  className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Select all
                </button>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <button
                  type="button"
                  onClick={() => clearAllInFlow('income')}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}
          </div>
          {incomeParents.length > 0 ? (
            <div className="space-y-1.5">
              {incomeParents.map((p) => renderTreeNode(p))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-400">No income categories</p>
          )}
        </div>

        {/* Column 2: Expenses Tree */}
        <div className="space-y-2 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800/60 md:pr-3 md:border-r md:border-slate-100 dark:md:border-slate-800/70">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800/60">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              Expenses
            </span>
            {expenseParents.length > 0 && (
              <div className="flex items-center gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => selectAllInFlow('expense')}
                  className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Select all
                </button>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <button
                  type="button"
                  onClick={() => clearAllInFlow('expense')}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}
          </div>
          {expenseParents.length > 0 ? (
            <div className="space-y-1.5">
              {expenseParents.map((p) => renderTreeNode(p))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-400">No expense categories</p>
          )}
        </div>

        {/* Column 3: Excluded & Other / Uncategorized */}
        <div className="space-y-2 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800/60">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800/60">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              {includeExcluded ? 'Excluded & Other' : 'Other'}
            </span>
            {includeExcluded && excludedParents.length > 0 && (
              <div className="flex items-center gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => selectAllInFlow('excluded')}
                  className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Select all
                </button>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <button
                  type="button"
                  onClick={() => clearAllInFlow('excluded')}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            {includeExcluded && excludedParents.map((p) => renderTreeNode(p))}

            {includeUncategorized && (
              <div className="flex items-center gap-1">
                <span className="w-5 shrink-0" />
                <button
                  type="button"
                  onClick={() => toggleSingleCategory(UNCATEGORIZED_FILTER_ID)}
                  className={filterButtonClass(isUncategorizedSelected ? 'selected' : 'unselected')}
                >
                  Uncategorized
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
