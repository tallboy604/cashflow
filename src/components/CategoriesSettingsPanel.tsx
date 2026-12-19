import React, { useMemo, useState } from 'react';
import { Check, FolderPlus, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { CategorizationRule, Category, FlowType, Transaction } from '../types/finance';
import { compareCategoriesByName, groupCategoriesByFlow } from '../utils/categories';
import { generateId } from '../utils/defaults';

interface CategoriesSettingsPanelProps {
  categories: Category[];
  rules: CategorizationRule[];
  transactions: Transaction[];
  onAddCategory: (category: Category) => void;
  onUpdateCategory: (category: Category) => void;
  onDeleteCategory: (categoryId: string, reassignToId: string | null) => void;
  onOpenRulesForCategory: (catId: string, filter?: boolean) => void;
}

interface CategoryFlowGroupProps {
  type: FlowType;
  title: string;
  subtitle: string;
  categories: Category[];
  txCountByCat: Map<string, number>;
  ruleCountByCat: Map<string, number>;
  editingId: string | null;
  editingName: string;
  onChangeEditingName: (val: string) => void;
  onStartEdit: (cat: Category) => void;
  onSaveEdit: (cat: Category) => void;
  onCancelEdit: () => void;
  onStartMove: (cat: Category) => void;
  onDeleteCategory: (categoryId: string, reassignToId: string | null) => void;
  onOpenRulesForCategory: (catId: string, filter?: boolean) => void;
}

function CategoryFlowGroup({
  type,
  title,
  subtitle,
  categories,
  txCountByCat,
  ruleCountByCat,
  editingId,
  editingName,
  onChangeEditingName,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onStartMove,
  onDeleteCategory,
  onOpenRulesForCategory,
}: CategoryFlowGroupProps) {
  const { parents, childrenByParent } = useMemo(
    () => groupCategoriesByFlow(categories, type),
    [categories, type]
  );

  const sectionCount = useMemo(
    () => categories.filter((c) => c.type === type).length,
    [categories, type]
  );

  return (
    <section className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            {title}
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {sectionCount}
        </span>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {parents.map((parent) => {
          const children = childrenByParent.get(parent.id) ?? [];
          const parentCount = txCountByCat.get(parent.id) ?? 0;
          const totalRulesForParent =
            (ruleCountByCat.get(parent.id) ?? 0) +
            children.reduce((sum, c) => sum + (ruleCountByCat.get(c.id) ?? 0), 0);

          return (
            <div key={parent.id} className="divide-y divide-slate-100/70 dark:divide-slate-800/50">
              <div className="px-4 py-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {editingId === parent.id ? (
                    <div className="flex items-center gap-1.5 flex-1 max-w-sm">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => onChangeEditingName(e.target.value)}
                        autoFocus
                        className="flex-1 min-h-[32px] bg-slate-50 dark:bg-[#1B2329] border border-blue-600 rounded-lg px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => onSaveEdit(parent)}
                        aria-label="Save category name"
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg bg-blue-600 text-white"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onCancelEdit}
                        aria-label="Cancel rename"
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="font-medium text-xs text-slate-900 dark:text-slate-100 truncate">
                        {parent.name}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        ({parentCount})
                      </span>
                      {totalRulesForParent > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenRulesForCategory(parent.id)}
                          title={`${totalRulesForParent} automation rule(s) assigned. Click to view.`}
                          className="text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5"
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          <span>{totalRulesForParent}</span>
                        </button>
                      )}
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onStartMove(parent)}
                    title={`Move "${parent.name}"`}
                    className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenRulesForCategory(parent.id, false)}
                    title={`Add automation rule for "${parent.name}"`}
                    className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartEdit(parent)}
                    aria-label={`Rename ${parent.name}`}
                    className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCategory(parent.id, null)}
                    aria-label={`Delete ${parent.name}`}
                    className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {children.map((child) => {
                const childCount = txCountByCat.get(child.id) ?? 0;
                const childRulesCount = ruleCountByCat.get(child.id) ?? 0;

                return (
                  <div
                    key={child.id}
                    className="px-4 py-1 pl-8 flex items-center justify-between gap-2 bg-slate-50/50 dark:bg-slate-900/30"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="text-slate-300 dark:text-slate-700">└</span>
                      {editingId === child.id ? (
                        <div className="flex items-center gap-1.5 flex-1 max-w-sm">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => onChangeEditingName(e.target.value)}
                            autoFocus
                            className="flex-1 min-h-[30px] bg-slate-50 dark:bg-[#1B2329] border border-blue-600 rounded-lg px-2.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => onSaveEdit(child)}
                            aria-label="Save category name"
                            className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg bg-blue-600 text-white"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={onCancelEdit}
                            aria-label="Cancel rename"
                            className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="text-xs text-slate-700 dark:text-slate-300 truncate">
                            {child.name}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            ({childCount})
                          </span>
                          {childRulesCount > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenRulesForCategory(child.id)}
                              title={`${childRulesCount} automation rule(s) assigned. Click to view.`}
                              className="text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5"
                            >
                              <Sparkles className="w-2.5 h-2.5" />
                              <span>{childRulesCount}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onStartMove(child)}
                        title={`Move "${child.name}"`}
                        className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <FolderPlus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenRulesForCategory(child.id, false)}
                        title={`Add automation rule for "${child.name}"`}
                        className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Sparkles className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartEdit(child)}
                        aria-label={`Rename ${child.name}`}
                        className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(child.id, parent.id)}
                        aria-label={`Delete ${child.name}`}
                        className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function CategoriesSettingsPanel({
  categories,
  rules,
  transactions,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onOpenRulesForCategory,
}: CategoriesSettingsPanelProps) {
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<FlowType>('expense');
  const [newParentId, setNewParentId] = useState<string>('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [movingCategory, setMovingCategory] = useState<Category | null>(null);
  const [targetParentId, setTargetParentId] = useState<string>('');

  const txCountByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.categoryId) {
        map.set(tx.categoryId, (map.get(tx.categoryId) ?? 0) + 1);
      }
    }
    return map;
  }, [transactions]);

  const ruleCountByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rules) {
      map.set(r.categoryId, (map.get(r.categoryId) ?? 0) + 1);
    }
    return map;
  }, [rules]);

  const parentCandidates = useMemo(
    () =>
      categories
        .filter((c) => c.type === newType && !c.parentId)
        .sort(compareCategoriesByName),
    [categories, newType]
  );

  const moveParentCandidates = useMemo(() => {
    if (!movingCategory) return [];
    return categories
      .filter((c) => c.type === movingCategory.type && !c.parentId && c.id !== movingCategory.id)
      .sort(compareCategoriesByName);
  }, [categories, movingCategory]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const maxOrder = categories.reduce((m, c) => Math.max(m, c.sortOrder), 0);
    onAddCategory({
      id: generateId('cat'),
      name: newName.trim(),
      type: newType,
      parentId: newParentId || null,
      sortOrder: maxOrder + 1,
    });
    setNewName('');
    setNewParentId('');
  };

  const handleStartEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditingName(cat.name);
  };

  const handleSaveEdit = (cat: Category) => {
    if (editingName.trim()) {
      onUpdateCategory({ ...cat, name: editingName.trim() });
    }
    setEditingId(null);
  };

  const startMoveCategory = (cat: Category) => {
    setMovingCategory(cat);
    setTargetParentId(cat.parentId ?? '');
  };

  const cancelMoveCategory = () => {
    setMovingCategory(null);
    setTargetParentId('');
  };

  const saveMoveCategory = () => {
    if (!movingCategory) return;
    const nextParentId = targetParentId || null;
    if (nextParentId === movingCategory.id) {
      cancelMoveCategory();
      return;
    }
    onUpdateCategory({
      ...movingCategory,
      parentId: nextParentId,
    });
    cancelMoveCategory();
  };

  const sharedGroupProps = {
    categories,
    txCountByCat,
    ruleCountByCat,
    editingId,
    editingName,
    onChangeEditingName: setEditingName,
    onStartEdit: handleStartEdit,
    onSaveEdit: handleSaveEdit,
    onCancelEdit: () => setEditingId(null),
    onStartMove: startMoveCategory,
    onDeleteCategory,
    onOpenRulesForCategory,
  };

  return (
    <>
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5"
      >
        <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
          Add Category or Sub-category
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Section
            </label>
            <select
              value={newType}
              onChange={(e) => {
                setNewType(e.target.value as FlowType);
                setNewParentId('');
              }}
              className="w-full min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
              <option value="excluded">Excluded / Transfer</option>
            </select>
          </div>

          <div className="sm:col-span-4">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Parent Category (optional)
            </label>
            <select
              value={newParentId}
              onChange={(e) => setNewParentId(e.target.value)}
              className="w-full min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="">None (Top-level category)</option>
              {parentCandidates.map((p) => (
                <option key={p.id} value={p.id}>
                  Inside: {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Name
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={newParentId ? 'Sub-category name' : 'Category name'}
              className="w-full min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>

          <div className="sm:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={!newName.trim()}
              className="w-full min-h-[36px] px-3 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </div>
      </form>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start">
        <div className="xl:col-span-7">
          <CategoryFlowGroup
            {...sharedGroupProps}
            type="expense"
            title="Expense Categories"
            subtitle="Outgoing cashflow across parent groups and sub-categories"
          />
        </div>
        <div className="xl:col-span-5 space-y-3.5">
          <CategoryFlowGroup
            {...sharedGroupProps}
            type="income"
            title="Income Categories"
            subtitle="Salary, cash back, reimbursements, and other inflows"
          />
          <CategoryFlowGroup
            {...sharedGroupProps}
            type="excluded"
            title="Excluded / Transfers"
            subtitle="Credit card payments and internal transfers omitted from totals"
          />
        </div>
      </div>

      {movingCategory && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-w-md w-full p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Move Category
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Reassign &quot;{movingCategory.name}&quot; to a new parent or top-level.
                </p>
              </div>
              <button
                type="button"
                onClick={cancelMoveCategory}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Parent Category
              </label>
              <select
                value={targetParentId}
                onChange={(e) => setTargetParentId(e.target.value)}
                className="w-full min-h-[38px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              >
                <option value="">None (Top-level category)</option>
                {moveParentCandidates.map((p) => (
                  <option key={p.id} value={p.id}>
                    Under: {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={cancelMoveCategory}
                className="min-h-[36px] px-4 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveMoveCategory}
                className="min-h-[36px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Location</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
