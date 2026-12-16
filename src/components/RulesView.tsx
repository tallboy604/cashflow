import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CategorizationRule,
  Category,
  RuleAppliesTo,
  RuleMatchType,
  Transaction,
} from '../types/finance';
import { buildCategoryDisplayNameMap, generateId } from '../utils/defaults';
import { CategorySelect } from './CategorySelect';

export interface RulesViewProps {
  rules: CategorizationRule[];
  categories: Category[];
  transactions: Transaction[];
  onAddRule: (rule: CategorizationRule) => void;
  onUpdateRule: (rule: CategorizationRule) => void;
  onDeleteRule: (ruleId: string) => void;
  onMoveRule: (ruleId: string, direction: 'up' | 'down' | 'top' | 'bottom') => void;
  onApplyRules: (overwriteExisting: boolean) => number;
  onImportHomeBankFile: (file: File) => void;
  onRestoreDefaults: () => void;
  embedded?: boolean;
  prefillCategoryId?: string | null;
  filterCategoryId?: string | null;
  onClearCategoryFilter?: () => void;
}

export function RulesView({
  rules,
  categories,
  transactions,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
  onMoveRule,
  onApplyRules,
  onImportHomeBankFile,
  onRestoreDefaults,
  embedded = false,
  prefillCategoryId = null,
  filterCategoryId = null,
  onClearCategoryFilter,
}: RulesViewProps) {
  const xhbInputRef = useRef<HTMLInputElement | null>(null);
  const keywordInputRef = useRef<HTMLInputElement | null>(null);
  const [keyword, setKeyword] = useState('');
  const [matchType, setMatchType] = useState<RuleMatchType>('contains');
  const [appliesTo, setAppliesTo] = useState<RuleAppliesTo>('all');
  const [categoryId, setCategoryId] = useState<string | null>(
    prefillCategoryId ?? categories.find((c) => c.type === 'expense')?.id ?? null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [applyFeedback, setApplyFeedback] = useState<string | null>(null);

  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editKeyword, setEditKeyword] = useState('');
  const [editMatchType, setEditMatchType] = useState<RuleMatchType>('contains');
  const [editAppliesTo, setEditAppliesTo] = useState<RuleAppliesTo>('all');
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);

  useEffect(() => {
    if (prefillCategoryId && categories.some((c) => c.id === prefillCategoryId)) {
      setCategoryId(prefillCategoryId);
    }
  }, [prefillCategoryId, categories]);

  useEffect(() => {
    if (!categoryId || !categories.some((c) => c.id === categoryId)) {
      setCategoryId(categories.find((c) => c.type === 'expense')?.id ?? categories[0]?.id ?? null);
    }
  }, [categories, categoryId]);

  const sortedRules = useMemo(
    () => [...rules].sort((a, b) => a.priority - b.priority),
    [rules]
  );

  const priorityIndexById = useMemo(
    () => new Map(sortedRules.map((r, i) => [r.id, i])),
    [sortedRules]
  );

  const categoryDisplayNameMap = useMemo(
    () => buildCategoryDisplayNameMap(categories),
    [categories]
  );

  const childIdsByParent = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const c of categories) {
      if (c.parentId) {
        let set = map.get(c.parentId);
        if (!set) {
          set = new Set<string>();
          map.set(c.parentId, set);
        }
        set.add(c.id);
      }
    }
    return map;
  }, [categories]);

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const childSet = filterCategoryId ? childIdsByParent.get(filterCategoryId) : undefined;
    return sortedRules.filter((rule) => {
      if (filterCategoryId) {
        const matchesCat =
          rule.categoryId === filterCategoryId || (childSet?.has(rule.categoryId) ?? false);
        if (!matchesCat) return false;
      }
      if (!q) return true;
      const catName = (categoryDisplayNameMap.get(rule.categoryId) ?? 'Uncategorized').toLowerCase();
      return rule.keyword.toLowerCase().includes(q) || catName.includes(q);
    });
  }, [sortedRules, searchQuery, filterCategoryId, childIdsByParent, categoryDisplayNameMap]);

  // Pre-normalize transactions once for fast rule match counting
  const normalizedTxs = useMemo(
    () =>
      transactions.map((tx) => {
        const trimmed = tx.description.trim();
        return {
          trimmed,
          lower: trimmed.toLowerCase(),
          flow: (tx.amount >= 0 ? 'income' : 'expense') as 'income' | 'expense',
        };
      }),
    [transactions]
  );

  // Compute how many transactions match each rule (standalone preview)
  const matchCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (normalizedTxs.length === 0) return counts;

    for (const rule of sortedRules) {
      const trimmedKw = rule.keyword.trim();
      if (!trimmedKw) {
        counts.set(rule.id, 0);
        continue;
      }

      let count = 0;
      if (rule.matchType === 'regex') {
        let re: RegExp | null = null;
        try {
          re = new RegExp(trimmedKw, 'i');
        } catch {
          re = null;
        }
        if (re) {
          for (let i = 0; i < normalizedTxs.length; i += 1) {
            const tx = normalizedTxs[i];
            if (rule.appliesTo !== 'all' && rule.appliesTo !== tx.flow) continue;
            if (re.test(tx.trimmed)) count += 1;
          }
        }
      } else {
        const terms = trimmedKw
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);
        if (terms.length > 0) {
          const isStartsWith = rule.matchType === 'startsWith';
          for (let i = 0; i < normalizedTxs.length; i += 1) {
            const tx = normalizedTxs[i];
            if (rule.appliesTo !== 'all' && rule.appliesTo !== tx.flow) continue;
            for (let t = 0; t < terms.length; t += 1) {
              if (isStartsWith ? tx.lower.startsWith(terms[t]) : tx.lower.includes(terms[t])) {
                count += 1;
                break;
              }
            }
          }
        }
      }
      counts.set(rule.id, count);
    }
    return counts;
  }, [sortedRules, normalizedTxs]);

  const uncategorizedCount = useMemo(() => {
    let count = 0;
    for (const t of transactions) {
      if (!t.categoryId) count += 1;
    }
    return count;
  }, [transactions]);

  const countRuleMatches = (
    rawKeyword: string,
    ruleMatchType: RuleMatchType,
    ruleAppliesTo: RuleAppliesTo
  ): number => {
    const trimmedKw = rawKeyword.trim();
    if (!trimmedKw || normalizedTxs.length === 0) return 0;

    let count = 0;
    if (ruleMatchType === 'regex') {
      let re: RegExp | null = null;
      try {
        re = new RegExp(trimmedKw, 'i');
      } catch {
        return 0;
      }
      for (let i = 0; i < normalizedTxs.length; i += 1) {
        const tx = normalizedTxs[i];
        if (ruleAppliesTo !== 'all' && ruleAppliesTo !== tx.flow) continue;
        if (re.test(tx.trimmed)) count += 1;
      }
    } else {
      const terms = trimmedKw
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      const isStartsWith = ruleMatchType === 'startsWith';
      for (let i = 0; i < normalizedTxs.length; i += 1) {
        const tx = normalizedTxs[i];
        if (ruleAppliesTo !== 'all' && ruleAppliesTo !== tx.flow) continue;
        for (let t = 0; t < terms.length; t += 1) {
          if (isStartsWith ? tx.lower.startsWith(terms[t]) : tx.lower.includes(terms[t])) {
            count += 1;
            break;
          }
        }
      }
    }
    return count;
  };

  // Live preview of the rule currently being typed
  const draftPreviewMatches = useMemo(() => {
    if (!categoryId) return 0;
    return countRuleMatches(keyword, matchType, appliesTo);
  }, [keyword, matchType, appliesTo, categoryId, normalizedTxs]);

  const editPreviewMatches = useMemo(() => {
    if (!editingRuleId || !editCategoryId) return 0;
    return countRuleMatches(editKeyword, editMatchType, editAppliesTo);
  }, [editingRuleId, editKeyword, editMatchType, editAppliesTo, editCategoryId, normalizedTxs]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim() || !categoryId) return;
    const maxPriority = sortedRules.reduce((max, r) => Math.max(max, r.priority), 0);
    onAddRule({
      id: generateId('rule'),
      keyword: keyword.trim(),
      matchType,
      appliesTo,
      categoryId,
      priority: maxPriority + 1,
      enabled: true,
    });
    setKeyword('');
    setApplyFeedback(null);
  };

  const handleRun = (overwrite: boolean) => {
    const count = onApplyRules(overwrite);
    setApplyFeedback(
      count > 0
        ? `Updated ${count} transaction(s) using your active keyword rules.`
        : 'No additional transactions matched your active rules.'
    );
  };

  const startEditingRule = (rule: CategorizationRule) => {
    setEditingRuleId(rule.id);
    setEditKeyword(rule.keyword);
    setEditMatchType(rule.matchType);
    setEditAppliesTo(rule.appliesTo);
    setEditCategoryId(rule.categoryId);
  };

  const cancelEditingRule = () => {
    setEditingRuleId(null);
  };

  const saveEditingRule = (rule: CategorizationRule) => {
    const trimmed = editKeyword.trim();
    if (!trimmed || !editCategoryId) return;
    onUpdateRule({
      ...rule,
      keyword: trimmed,
      matchType: editMatchType,
      appliesTo: editAppliesTo,
      categoryId: editCategoryId,
    });
    setEditingRuleId(null);
    setApplyFeedback(null);
  };

  const filterCategoryLabel = filterCategoryId
    ? categoryDisplayNameMap.get(filterCategoryId) ?? null
    : null;

  return (
    <div className="space-y-3">
      {/* Header or Embedded Action Bar */}
      {!embedded ? (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50 tracking-tight">
              Keyword Rules
            </h1>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Evaluated top to bottom across {sortedRules.length} rules
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={xhbInputRef}
              type="file"
              accept=".xhb,.xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportHomeBankFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => xhbInputRef.current?.click()}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import .xhb
            </button>
            <button
              type="button"
              onClick={onRestoreDefaults}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Load Defaults
            </button>
            <button
              type="button"
              disabled={transactions.length === 0}
              onClick={() => handleRun(false)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Apply to Uncategorized ({uncategorizedCount})
            </button>
            <button
              type="button"
              disabled={transactions.length === 0}
              onClick={() => handleRun(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              Re-apply to All
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Evaluated top to bottom across {sortedRules.length} keyword rules
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={transactions.length === 0}
              onClick={() => handleRun(false)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Apply to Uncategorized ({uncategorizedCount})
            </button>
            <button
              type="button"
              disabled={transactions.length === 0}
              onClick={() => handleRun(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              Re-apply to All
            </button>
          </div>
        </div>
      )}

      {applyFeedback && (
        <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-300">
          {applyFeedback}
        </div>
      )}

      {/* Create Rule Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            New Keyword Rule
          </h2>
          {keyword.trim() && (
            <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Matches {draftPreviewMatches} existing transaction(s)
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-4">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Keywords (comma-separated for OR)
            </label>
            <input
              ref={keywordInputRef}
              type="text"
              required
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="e.g., COSTCO, LOBLAWS, METRO"
              className="w-full min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Match Mode
            </label>
            <select
              value={matchType}
              onChange={(e) => setMatchType(e.target.value as RuleMatchType)}
              className="w-full min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="contains">Contains</option>
              <option value="startsWith">Starts with</option>
              <option value="regex">Regex</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Applies To
            </label>
            <select
              value={appliesTo}
              onChange={(e) => setAppliesTo(e.target.value as RuleAppliesTo)}
              className="w-full min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="all">Any flow</option>
              <option value="expense">Expenses only</option>
              <option value="income">Income only</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Assign Category
            </label>
            <CategorySelect
              categories={categories}
              value={categoryId}
              onChange={setCategoryId}
              includeUncategorized={false}
              className="w-full min-h-[36px] py-1.5 text-xs bg-slate-50 dark:bg-[#1B2329]"
              ariaLabel="Rule target category"
            />
          </div>

          <div className="md:col-span-1 flex items-end">
            <button
              type="submit"
              disabled={!keyword.trim() || !categoryId}
              className="w-full min-h-[36px] px-3 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1 disabled:opacity-40 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span className="md:hidden">Add Rule</span>
            </button>
          </div>
        </div>
      </form>

      {/* Rules List */}
      <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter rules by keyword or category..."
                aria-label="Filter keyword rules"
                className="w-full min-h-[34px] pl-8.5 pr-3 py-1 bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
            </div>

            {filterCategoryLabel && onClearCategoryFilter && (
              <button
                type="button"
                onClick={onClearCategoryFilter}
                className="min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5 hover:bg-blue-100 dark:hover:bg-blue-950 transition-colors whitespace-nowrap"
              >
                <span>Category: {filterCategoryLabel}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {searchQuery.trim() || filterCategoryLabel
              ? `${filteredRules.length} of ${sortedRules.length} rules`
              : `${sortedRules.length} active rules`}
          </span>
        </div>

        {filteredRules.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {sortedRules.length === 0
              ? 'No keyword rules yet. Add one above to automate transaction categorization.'
              : 'No keyword rules match your current filter.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredRules.map((rule) => {
              const priorityIndex = priorityIndexById.get(rule.id) ?? -1;
              const isEditing = editingRuleId === rule.id;

              if (isEditing) {
                return (
                  <form
                    key={rule.id}
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveEditingRule(rule);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        cancelEditingRule();
                      }
                    }}
                    className="px-3.5 py-3 bg-blue-50/50 dark:bg-blue-950/20 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                        Editing Rule #{priorityIndex + 1}
                      </span>
                      {editKeyword.trim() && (
                        <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                          Matches {editPreviewMatches.toLocaleString()} transaction(s)
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                      <div className="md:col-span-4">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Keywords
                        </label>
                        <input
                          type="text"
                          required
                          autoFocus
                          value={editKeyword}
                          onChange={(e) => setEditKeyword(e.target.value)}
                          placeholder="e.g., COSTCO, LOBLAWS"
                          className="w-full min-h-[34px] bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Match Mode
                        </label>
                        <select
                          value={editMatchType}
                          onChange={(e) => setEditMatchType(e.target.value as RuleMatchType)}
                          className="w-full min-h-[34px] bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                        >
                          <option value="contains">Contains</option>
                          <option value="startsWith">Starts with</option>
                          <option value="regex">Regex</option>
                        </select>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Applies To
                        </label>
                        <select
                          value={editAppliesTo}
                          onChange={(e) => setEditAppliesTo(e.target.value as RuleAppliesTo)}
                          className="w-full min-h-[34px] bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                        >
                          <option value="all">Any flow</option>
                          <option value="expense">Expenses only</option>
                          <option value="income">Income only</option>
                        </select>
                      </div>

                      <div className="md:col-span-4">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Assign Category
                        </label>
                        <CategorySelect
                          categories={categories}
                          value={editCategoryId}
                          onChange={setEditCategoryId}
                          includeUncategorized={false}
                          className="w-full min-h-[34px] py-1 text-xs bg-white dark:bg-[#161D22]"
                          ariaLabel="Edit rule target category"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={cancelEditingRule}
                        className="min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!editKeyword.trim() || !editCategoryId}
                        className="min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white disabled:opacity-40 inline-flex items-center gap-1 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Save Rule
                      </button>
                    </div>
                  </form>
                );
              }

              return (
                <div
                  key={rule.id}
                  className={`px-3.5 py-1.5 flex items-center justify-between gap-2.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30 ${
                    !rule.enabled ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) =>
                        onUpdateRule({ ...rule, enabled: e.target.checked })
                      }
                      aria-label={`Enable rule ${rule.keyword}`}
                      className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() => startEditingRule(rule)}
                      className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-2.5 text-left group"
                    >
                      <span className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                        {rule.keyword}
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 shrink-0">
                        <span>
                          {rule.matchType === 'contains'
                            ? 'Contains'
                            : rule.matchType === 'startsWith'
                            ? 'Starts with'
                            : 'Regex'}
                        </span>
                        {rule.appliesTo !== 'all' && (
                          <>
                            <span>·</span>
                            <span>
                              {rule.appliesTo === 'expense' ? 'Expenses only' : 'Income only'}
                            </span>
                          </>
                        )}
                        <span>·</span>
                        <span className="text-blue-600 dark:text-blue-400 font-medium">
                          → {categoryDisplayNameMap.get(rule.categoryId) ?? 'Uncategorized'}
                        </span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{matchCounts.get(rule.id) ?? 0}</span>
                      </p>
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditingRule(rule)}
                      aria-label={`Edit rule ${rule.keyword}`}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={priorityIndex <= 0}
                      onClick={() => onMoveRule(rule.id, 'top')}
                      title="Move rule to top"
                      aria-label="Move rule to top"
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
                    >
                      <ArrowUpToLine className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={priorityIndex <= 0}
                      onClick={() => onMoveRule(rule.id, 'up')}
                      title="Move rule up"
                      aria-label="Move rule higher priority"
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={priorityIndex === -1 || priorityIndex >= sortedRules.length - 1}
                      onClick={() => onMoveRule(rule.id, 'down')}
                      title="Move rule down"
                      aria-label="Move rule lower priority"
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={priorityIndex === -1 || priorityIndex >= sortedRules.length - 1}
                      onClick={() => onMoveRule(rule.id, 'bottom')}
                      title="Move rule to bottom"
                      aria-label="Move rule to bottom"
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
                    >
                      <ArrowDownToLine className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (editingRuleId === rule.id) setEditingRuleId(null);
                        onDeleteRule(rule.id);
                      }}
                      aria-label="Delete rule"
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
