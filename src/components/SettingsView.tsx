import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Check,
  CreditCard,
  FolderPlus,
  Landmark,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { AccountType, CategorizationRule, Category, FlowType, Transaction } from '../types/finance';
import { ACCOUNT_TYPE_OPTIONS, formatCurrency, generateId } from '../utils/defaults';
import { RulesView } from './RulesView';

export interface SettingsViewProps {
  categories: Category[];
  rules: CategorizationRule[];
  transactions: Transaction[];
  allAccounts: string[];
  closedAccounts?: string[];
  accountTypes?: Record<string, AccountType>;
  currency: string;
  onAddCategory: (category: Category) => void;
  onUpdateCategory: (category: Category) => void;
  onDeleteCategory: (categoryId: string, reassignToId: string | null) => void;
  onAddRule: (rule: CategorizationRule) => void;
  onUpdateRule: (rule: CategorizationRule) => void;
  onDeleteRule: (ruleId: string) => void;
  onMoveRule: (ruleId: string, direction: 'up' | 'down' | 'top' | 'bottom') => void;
  onApplyRules: (overwriteExisting: boolean) => number;
  onImportHomeBankFile: (file: File) => void;
  onRestoreDefaults: () => void;
  onRenameAccount: (oldName: string, newName: string) => void;
  onSetAccountType?: (account: string, type: AccountType | null) => void;
  onToggleAccountClosed?: (account: string) => void;
  onViewAccountTransactions?: (account: string) => void;
  initialSubTab?: 'categories' | 'rules' | 'accounts';
}

type SettingsSubTab = 'categories' | 'rules' | 'accounts';

export function SettingsView({
  categories,
  rules,
  transactions,
  allAccounts,
  closedAccounts = [],
  accountTypes = {},
  currency,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
  onMoveRule,
  onApplyRules,
  onImportHomeBankFile,
  onRestoreDefaults,
  onRenameAccount,
  onSetAccountType,
  onToggleAccountClosed,
  onViewAccountTransactions,
  initialSubTab = 'categories',
}: SettingsViewProps) {
  const xhbInputRef = useRef<HTMLInputElement | null>(null);
  const [subTab, setSubTab] = useState<SettingsSubTab>(initialSubTab);
  const [ruleFilterCategoryId, setRuleFilterCategoryId] = useState<string | null>(null);
  const [rulePrefillCategoryId, setRulePrefillCategoryId] = useState<string | null>(null);

  // Category creation state
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<FlowType>('expense');
  const [newParentId, setNewParentId] = useState<string>('');

  // Category editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [movingCategory, setMovingCategory] = useState<Category | null>(null);
  const [targetParentId, setTargetParentId] = useState<string>('');

  // Account management state
  const [accountSearch, setAccountSearch] = useState('');
  const [accountTypeFilter, setAccountTypeFilter] = useState<'all' | 'unassigned' | AccountType>('all');
  const [editingAccountName, setEditingAccountName] = useState<string | null>(null);
  const [targetAccountName, setTargetAccountName] = useState('');
  const [newAccountInput, setNewAccountInput] = useState('');

  const startRenameAccount = (accountName: string) => {
    setEditingAccountName(accountName);
    setTargetAccountName(accountName);
  };

  const cancelRenameAccount = () => {
    setEditingAccountName(null);
    setTargetAccountName('');
  };

  const saveRenameAccount = (oldName: string) => {
    const trimmed = targetAccountName.trim();
    if (!trimmed || trimmed === oldName) {
      cancelRenameAccount();
      return;
    }
    onRenameAccount(oldName, trimmed);
    cancelRenameAccount();
  };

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

  // Account statistics
  const accountStats = useMemo(() => {
    const map = new Map<
      string,
      {
        count: number;
        inflows: number;
        outflows: number;
        net: number;
        earliestDate: string | null;
        latestDate: string | null;
      }
    >();

    for (const acct of allAccounts) {
      map.set(acct, {
        count: 0,
        inflows: 0,
        outflows: 0,
        net: 0,
        earliestDate: null,
        latestDate: null,
      });
    }

    for (let i = 0; i < transactions.length; i += 1) {
      const tx = transactions[i];
      const acct = tx.account?.trim() || 'Uncategorized Account';
      let entry = map.get(acct);
      if (!entry) {
        entry = {
          count: 0,
          inflows: 0,
          outflows: 0,
          net: 0,
          earliestDate: null,
          latestDate: null,
        };
        map.set(acct, entry);
      }
      entry.count += 1;
      entry.net += tx.amount;
      if (tx.amount > 0) entry.inflows += tx.amount;
      else entry.outflows += -tx.amount;

      if (!entry.earliestDate || tx.date < entry.earliestDate) {
        entry.earliestDate = tx.date;
      }
      if (!entry.latestDate || tx.date > entry.latestDate) {
        entry.latestDate = tx.date;
      }
    }

    return map;
  }, [allAccounts, transactions]);

  // Filtered accounts list
  const filteredAccounts = useMemo(() => {
    const query = accountSearch.trim().toLowerCase();
    const sorted = Array.from(allAccounts).sort((a, b) => {
      const countA = accountStats.get(a)?.count ?? 0;
      const countB = accountStats.get(b)?.count ?? 0;
      return countB - countA || a.localeCompare(b);
    });

    return sorted.filter((a) => {
      if (query && !a.toLowerCase().includes(query)) return false;
      const t = accountTypes[a] ?? null;
      if (accountTypeFilter === 'unassigned') return t === null;
      if (accountTypeFilter !== 'all') return t === accountTypeFilter;
      return true;
    });
  }, [allAccounts, accountSearch, accountStats, accountTypeFilter, accountTypes]);

  const renderAccountIcon = (type?: AccountType) => {
    switch (type) {
      case 'cash':
        return <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
      case 'chequing_savings':
        return <Landmark className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />;
      case 'credit':
        return <CreditCard className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />;
      case 'investment':
        return <TrendingUp className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />;
      default:
        return <Landmark className="w-4 h-4 text-slate-400 shrink-0" />;
    }
  };

  const parentCandidates = useMemo(
    () =>
      categories
        .filter((c) => c.type === newType && !c.parentId)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.name.localeCompare(b.name)),
    [categories, newType]
  );

  const moveParentCandidates = useMemo(() => {
    if (!movingCategory) return [];
    return categories
      .filter((c) => c.type === movingCategory.type && !c.parentId && c.id !== movingCategory.id)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.name.localeCompare(b.name));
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

  const openRulesForCategory = (catId: string, filter = true) => {
    setRuleFilterCategoryId(filter ? catId : null);
    setRulePrefillCategoryId(catId);
    setSubTab('rules');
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
    // Prevent moving category into itself or its own children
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

  const fmt = (amount: number, showPlus = false) =>
    formatCurrency(amount, currency, { wholeDollars: true, showPlus });

  const renderSection = (type: FlowType, title: string, subtitle: string) => {
    const parents = categories
      .filter((c) => c.type === type && !c.parentId)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.name.localeCompare(b.name));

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
            {categories.filter((c) => c.type === type).length}
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {parents.map((parent) => {
            const children = categories
              .filter((c) => c.parentId === parent.id)
              .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.name.localeCompare(b.name));
            const parentCount = txCountByCat.get(parent.id) ?? 0;
            const totalRulesForParent =
              (ruleCountByCat.get(parent.id) ?? 0) +
              children.reduce((sum, c) => sum + (ruleCountByCat.get(c.id) ?? 0), 0);

            return (
              <div key={parent.id} className="divide-y divide-slate-100/70 dark:divide-slate-800/50">
                {/* Parent Row */}
                <div className="px-4 py-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {editingId === parent.id ? (
                      <div className="flex items-center gap-1.5 flex-1 max-w-sm">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          autoFocus
                          className="flex-1 min-h-[32px] bg-slate-50 dark:bg-[#1B2329] border border-blue-600 rounded-lg px-2.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (editingName.trim()) {
                              onUpdateCategory({ ...parent, name: editingName.trim() });
                            }
                            setEditingId(null);
                          }}
                          aria-label="Save category name"
                          className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg bg-blue-600 text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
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
                            onClick={() => openRulesForCategory(parent.id)}
                            title={`${totalRulesForParent} keyword rule(s) assigned. Click to view.`}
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
                      onClick={() => startMoveCategory(parent)}
                      title={`Move "${parent.name}"`}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openRulesForCategory(parent.id, false)}
                      title={`Add keyword auto-rule for "${parent.name}"`}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(parent.id);
                        setEditingName(parent.name);
                      }}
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

                {/* Sub-categories */}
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
                              onChange={(e) => setEditingName(e.target.value)}
                              autoFocus
                              className="flex-1 min-h-[30px] bg-slate-50 dark:bg-[#1B2329] border border-blue-600 rounded-lg px-2.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (editingName.trim()) {
                                  onUpdateCategory({ ...child, name: editingName.trim() });
                                }
                                setEditingId(null);
                              }}
                              aria-label="Save category name"
                              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg bg-blue-600 text-white"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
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
                                onClick={() => openRulesForCategory(child.id)}
                                title={`${childRulesCount} keyword rule(s) assigned. Click to view.`}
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
                          onClick={() => startMoveCategory(child)}
                          title={`Move "${child.name}"`}
                          className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <FolderPlus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openRulesForCategory(child.id, false)}
                          title={`Add keyword auto-rule for "${child.name}"`}
                          className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Sparkles className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(child.id);
                            setEditingName(child.name);
                          }}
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
  };

  return (
    <div className="space-y-3">
      {/* Unified Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50 tracking-tight">
            Settings
          </h1>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {categories.length} categories · {rules.length} keyword rules · {allAccounts.length} accounts
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Segmented Switcher for Settings */}
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
            <button
              type="button"
              onClick={() => setSubTab('categories')}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === 'categories'
                  ? 'bg-white dark:bg-[#161D22] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Categories ({categories.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('rules')}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === 'rules'
                  ? 'bg-white dark:bg-[#161D22] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Keyword Rules ({rules.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('accounts')}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === 'accounts'
                  ? 'bg-white dark:bg-[#161D22] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Accounts ({allAccounts.length})
            </button>
          </div>

          {subTab === 'categories' && (
            <>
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
            </>
          )}
        </div>
      </div>

      {/* Rules Sub-Tab */}
      {subTab === 'rules' && (
        <RulesView
          embedded
          rules={rules}
          categories={categories}
          transactions={transactions}
          onAddRule={onAddRule}
          onUpdateRule={onUpdateRule}
          onDeleteRule={onDeleteRule}
          onMoveRule={onMoveRule}
          onApplyRules={onApplyRules}
          onImportHomeBankFile={onImportHomeBankFile}
          onRestoreDefaults={onRestoreDefaults}
          prefillCategoryId={rulePrefillCategoryId}
          filterCategoryId={ruleFilterCategoryId}
          onClearCategoryFilter={() => setRuleFilterCategoryId(null)}
        />
      )}

      {/* Accounts Sub-Tab */}
      {subTab === 'accounts' && (
        <div className="space-y-3.5">
          {/* Accounts Header Controls */}
          <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                Manage Accounts
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Assign account types, rename accounts to update all transactions, or mark accounts as closed
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by account type"
                value={accountTypeFilter}
                onChange={(e) =>
                  setAccountTypeFilter(e.target.value as 'all' | 'unassigned' | AccountType)
                }
                className="min-h-[34px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              >
                <option value="all">All types</option>
                {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                <option value="unassigned">Unassigned</option>
              </select>

              <div className="relative min-w-[160px] flex-1 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Filter accounts…"
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                  className="w-full min-h-[34px] pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
              </div>
            </div>
          </div>

          {/* Accounts List Table */}
          <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredAccounts.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  {accountSearch || accountTypeFilter !== 'all'
                    ? 'No accounts match your filter.'
                    : 'No accounts found in your ledger.'}
                </div>
              ) : (
                filteredAccounts.map((account) => {
                  const stats = accountStats.get(account);
                  const isEditing = editingAccountName === account;
                  const targetConflict =
                    targetAccountName.trim() &&
                    targetAccountName.trim().toLowerCase() !== account.toLowerCase() &&
                    allAccounts.some(
                      (a) => a.toLowerCase() === targetAccountName.trim().toLowerCase()
                    );

                  return (
                    <div
                      key={account}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        {isEditing ? (
                          <div className="space-y-2 max-w-md">
                            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                              Rename Account
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                autoFocus
                                value={targetAccountName}
                                onChange={(e) => setTargetAccountName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveRenameAccount(account);
                                  if (e.key === 'Escape') cancelRenameAccount();
                                }}
                                className="flex-1 min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-blue-600 rounded-xl px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                              />
                              <button
                                type="button"
                                disabled={!targetAccountName.trim()}
                                onClick={() => saveRenameAccount(account)}
                                className="min-h-[36px] px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Save</span>
                              </button>
                              <button
                                type="button"
                                onClick={cancelRenameAccount}
                                className="min-h-[36px] px-2.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {targetConflict && (
                              <div className="flex items-start gap-1.5 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-[11px] text-amber-800 dark:text-amber-300">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                                <span>
                                  An account named &quot;{targetAccountName.trim()}&quot; already exists. Saving will merge all {stats?.count ?? 0} transactions from &quot;{account}&quot; into &quot;{targetAccountName.trim()}&quot;.
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            {renderAccountIcon(accountTypes[account])}
                            <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">
                              {account}
                            </span>
                            {closedAccounts.includes(account) && (
                              <span className="text-[10px] font-medium font-sans px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                                Closed
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          <span>
                            {stats?.count.toLocaleString() ?? 0} transaction{stats?.count === 1 ? '' : 's'}
                          </span>
                          {stats?.earliestDate && stats?.latestDate && (
                            <>
                              <span>·</span>
                              <span>
                                {stats.earliestDate} to {stats.latestDate}
                              </span>
                            </>
                          )}
                          <span>·</span>
                          <span
                            className={`font-semibold ${
                              (stats?.net ?? 0) >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            Net: {fmt(stats?.net ?? 0, true)}
                          </span>
                        </div>
                      </div>

                      {!isEditing && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                          {onSetAccountType && (
                            <select
                              aria-label={`Account type for ${account}`}
                              value={accountTypes[account] ?? ''}
                              onChange={(e) =>
                                onSetAccountType(
                                  account,
                                  e.target.value ? (e.target.value as AccountType) : null
                                )
                              }
                              className="min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/30 cursor-pointer"
                            >
                              <option value="">Type: Unassigned</option>
                              {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          )}

                          {onToggleAccountClosed && (
                            <button
                              type="button"
                              onClick={() => onToggleAccountClosed(account)}
                              className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                                closedAccounts.includes(account)
                                  ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {closedAccounts.includes(account) ? 'Reopen Account' : 'Mark as Closed'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => startRenameAccount(account)}
                            className="min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5 text-slate-400" />
                            <span>Rename</span>
                          </button>

                          {onViewAccountTransactions && (
                            <button
                              type="button"
                              onClick={() => onViewAccountTransactions(account)}
                              className="min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center gap-1 transition-colors"
                            >
                              <span>View Txs</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Categories Sub-Tab */}
      {subTab === 'categories' && (
        <>
          {/* Add Category Form */}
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
              {renderSection(
                'expense',
                'Expense Categories',
                'Outgoing cashflow across parent groups and sub-categories'
              )}
            </div>
            <div className="xl:col-span-5 space-y-3.5">
              {renderSection(
                'income',
                'Income Categories',
                'Salary, cash back, reimbursements, and other inflows'
              )}
              {renderSection(
                'excluded',
                'Excluded / Transfers',
                'Credit card payments and internal transfers omitted from totals'
              )}
            </div>
          </div>
        </>
      )}

      {/* Move Category Modal */}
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
    </div>
  );
}
