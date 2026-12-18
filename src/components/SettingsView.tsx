import { useState } from 'react';
import { AccountType, CategorizationRule, Category, Transaction } from '../types/finance';
import { AccountsSettingsPanel } from './AccountsSettingsPanel';
import { CategoriesSettingsPanel } from './CategoriesSettingsPanel';
import { HomeBankConfigActions } from './HomeBankConfigActions';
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
  const [subTab, setSubTab] = useState<SettingsSubTab>(initialSubTab);
  const [ruleFilterCategoryId, setRuleFilterCategoryId] = useState<string | null>(null);
  const [rulePrefillCategoryId, setRulePrefillCategoryId] = useState<string | null>(null);

  const openRulesForCategory = (catId: string, filter = true) => {
    setRuleFilterCategoryId(filter ? catId : null);
    setRulePrefillCategoryId(catId);
    setSubTab('rules');
  };

  const tabs: Array<{ id: SettingsSubTab; label: string }> = [
    { id: 'categories', label: `Categories (${categories.length})` },
    { id: 'rules', label: `Keyword Rules (${rules.length})` },
    { id: 'accounts', label: `Accounts (${allAccounts.length})` },
  ];

  return (
    <div className="space-y-3">
      {/* Unified Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50 tracking-tight">
            Settings
          </h1>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {categories.length} categories · {rules.length} keyword rules · {allAccounts.length}{' '}
            accounts
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  subTab === tab.id
                    ? 'bg-white dark:bg-[#161D22] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'categories' && (
            <HomeBankConfigActions
              onImportHomeBankFile={onImportHomeBankFile}
              onRestoreDefaults={onRestoreDefaults}
            />
          )}
        </div>
      </div>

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

      {subTab === 'accounts' && (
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

      {subTab === 'categories' && (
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
    </div>
  );
}
