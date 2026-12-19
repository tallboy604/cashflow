import { useState } from 'react';
import { Database, Palette, RotateCcw, Sparkles, Tags, Wallet } from 'lucide-react';
import {
  AccountType,
  CategorizationRule,
  Category,
  LedgerDocument,
  Transaction,
} from '../types/finance';
import { AccountsSettingsPanel } from './AccountsSettingsPanel';
import { CategoriesSettingsPanel } from './CategoriesSettingsPanel';
import { DisplaySettingsPanel } from './DisplaySettingsPanel';
import { RulesView } from './RulesView';
import { StorageSettingsPanel } from './StorageSettingsPanel';

export type SettingsSubTab = 'categories' | 'rules' | 'accounts' | 'display' | 'storage';

const SETTINGS_TABS: Array<{
  id: SettingsSubTab;
  label: string;
  hint: string;
  description: string;
  icon: typeof Tags;
}> = [
  {
    id: 'categories',
    label: 'Categories',
    hint: 'Groups & subcategories',
    description: 'Organize expense, income, and excluded transfer categories',
    icon: Tags,
  },
  {
    id: 'rules',
    label: 'Automation Rules',
    hint: 'Auto-categorize matching',
    description: 'Match transaction descriptions automatically in priority order',
    icon: Sparkles,
  },
  {
    id: 'accounts',
    label: 'Accounts',
    hint: 'Types, names & status',
    description: 'Manage account classifications, renames, and closed accounts',
    icon: Wallet,
  },
  {
    id: 'display',
    label: 'Display',
    hint: 'Theme & currency',
    description: 'Choose light or dark mode and display currency formatting',
    icon: Palette,
  },
  {
    id: 'storage',
    label: 'Storage',
    hint: 'Browser storage',
    description: 'Manage automatic browser storage on this device',
    icon: Database,
  },
];

export interface SettingsViewProps {
  categories: Category[];
  rules: CategorizationRule[];
  transactions: Transaction[];
  allAccounts: string[];
  closedAccounts?: string[];
  accountTypes?: Record<string, AccountType>;
  currency: string;
  ledger: LedgerDocument;
  browserSavedAt: string | null;
  isFileBusy: boolean;
  isDark: boolean;
  onSetDarkMode: (isDark: boolean) => void;
  onRequestClearBrowserStorage: () => void;
  onChangeCurrency: (currency: string) => void;
  onAddCategory: (category: Category) => void;
  onUpdateCategory: (category: Category) => void;
  onDeleteCategory: (categoryId: string, reassignToId: string | null) => void;
  onAddRule: (rule: CategorizationRule) => void;
  onUpdateRule: (rule: CategorizationRule) => void;
  onDeleteRule: (ruleId: string) => void;
  onMoveRule: (ruleId: string, direction: 'up' | 'down' | 'top' | 'bottom') => void;
  onApplyRules: (overwriteExisting: boolean) => number;
  onRestoreDefaults: () => void;
  onRenameAccount: (oldName: string, newName: string) => void;
  onSetAccountType?: (account: string, type: AccountType | null) => void;
  onToggleAccountClosed?: (account: string) => void;
  onViewAccountTransactions?: (account: string) => void;
  subTab?: SettingsSubTab;
  onSelectSubTab?: (tab: SettingsSubTab) => void;
}

export function SettingsView({
  categories,
  rules,
  transactions,
  allAccounts,
  closedAccounts = [],
  accountTypes = {},
  currency,
  ledger,
  browserSavedAt,
  isFileBusy,
  isDark,
  onSetDarkMode,
  onRequestClearBrowserStorage,
  onChangeCurrency,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
  onMoveRule,
  onApplyRules,
  onRestoreDefaults,
  onRenameAccount,
  onSetAccountType,
  onToggleAccountClosed,
  onViewAccountTransactions,
  subTab: controlledSubTab,
  onSelectSubTab,
}: SettingsViewProps) {
  const [internalSubTab, setInternalSubTab] = useState<SettingsSubTab>('categories');
  const [ruleFilterCategoryId, setRuleFilterCategoryId] = useState<string | null>(null);
  const [rulePrefillCategoryId, setRulePrefillCategoryId] = useState<string | null>(null);

  const currentSubTab = controlledSubTab ?? internalSubTab;
  const setSubTab = (tab: SettingsSubTab) => {
    setInternalSubTab(tab);
    onSelectSubTab?.(tab);
  };

  const activeTabMeta =
    SETTINGS_TABS.find((t) => t.id === currentSubTab) ?? SETTINGS_TABS[0];

  const openRulesForCategory = (catId: string, filter = true) => {
    setRuleFilterCategoryId(filter ? catId : null);
    setRulePrefillCategoryId(catId);
    setSubTab('rules');
  };

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50 tracking-tight">
          Settings
        </h1>
      </div>

      <nav
        aria-label="Select settings section"
        className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-1 sm:p-1.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1 sm:gap-1.5 shadow-2xs"
      >
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[38px] sm:min-h-[46px] px-2 sm:px-2.5 py-1.5 rounded-lg text-left flex items-center gap-1.5 sm:gap-2.5 transition-all cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
              }`}
            >
              <span
                className={`w-6 h-6 sm:w-7 sm:h-7 rounded-md sm:rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-xs sm:text-[13px] font-semibold leading-tight truncate">
                  {tab.label}
                </span>
                <span
                  className={`hidden sm:block text-[11px] leading-tight mt-0.5 truncate ${
                    isActive ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.hint}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="pt-0.5 border-t border-slate-200/70 dark:border-slate-800/70" />

      {/* Active Settings Section Name & Description */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-50 tracking-tight">
            {activeTabMeta.label}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {activeTabMeta.description}
          </span>
        </div>

        {currentSubTab === 'categories' && (
          <button
            type="button"
            onClick={onRestoreDefaults}
            className="self-start sm:self-auto min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Load Defaults
          </button>
        )}
      </div>

      {currentSubTab === 'rules' && (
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
          onRestoreDefaults={onRestoreDefaults}
          prefillCategoryId={rulePrefillCategoryId}
          filterCategoryId={ruleFilterCategoryId}
          onClearCategoryFilter={() => setRuleFilterCategoryId(null)}
        />
      )}

      {currentSubTab === 'accounts' && (
        <AccountsSettingsPanel
          allAccounts={allAccounts}
          transactions={transactions}
          closedAccounts={closedAccounts}
          accountTypes={accountTypes}
          currency={currency}
          onRenameAccount={onRenameAccount}
          onSetAccountType={onSetAccountType}
          onToggleAccountClosed={onToggleAccountClosed}
          onViewAccountTransactions={onViewAccountTransactions}
        />
      )}

      {currentSubTab === 'categories' && (
        <CategoriesSettingsPanel
          categories={categories}
          rules={rules}
          transactions={transactions}
          onAddCategory={onAddCategory}
          onUpdateCategory={onUpdateCategory}
          onDeleteCategory={onDeleteCategory}
          onOpenRulesForCategory={openRulesForCategory}
        />
      )}

      {currentSubTab === 'display' && (
        <DisplaySettingsPanel
          isDark={isDark}
          currency={currency}
          onSetDarkMode={onSetDarkMode}
          onChangeCurrency={onChangeCurrency}
        />
      )}

      {currentSubTab === 'storage' && (
        <StorageSettingsPanel
          browserSavedAt={browserSavedAt}
          isFileBusy={isFileBusy}
          ledger={ledger}
          onRequestClearBrowserStorage={onRequestClearBrowserStorage}
        />
      )}
    </div>
  );
}
