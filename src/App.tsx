import { useCallback, useMemo, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { AnnualReportView, ReportSubTab } from './components/AnnualReportView';
import { AppSidebar, MobileBottomNav, MobileTopBar, NavTab } from './components/AppNavigation';
import { AutoCategorizeConfirmModal } from './components/AutoCategorizeConfirmModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DrillDownSheet } from './components/DrillDownSheet';
import { ImportModal } from './components/ImportModal';
import { SettingsView } from './components/SettingsView';
import { StorageModal } from './components/StorageModal';
import { TransactionEditorModal } from './components/TransactionEditorModal';
import { TransactionsView } from './components/TransactionsView';
import { WelcomeView } from './components/WelcomeView';
import { useLedgerPersistence } from './hooks/useLedgerPersistence';
import { useToast } from './hooks/useToast';
import {
  AccountType,
  CategorizationRule,
  Category,
  DrillDownContext,
  ParsedImportRow,
  Transaction,
} from './types/finance';
import { applyRulesToTransactions } from './utils/categorizer';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_RULES,
  generateId,
  getAccountTypeLabel,
} from './utils/defaults';
import { filterDrillDownTransactions } from './utils/drillDown';
import { parseHomeBankXhbCategoriesAndRules } from './utils/homebank';
import {
  createImportHash,
  ImportProgressCallback,
  SLICE_BUDGET_MS,
  yieldToMain,
} from './utils/importers';

export default function App() {
  const { toastState, showToast } = useToast();

  // Navigation & Modals
  const [activeTab, setActiveTab] = useState<NavTab>('report');
  const [reportSubTab, setReportSubTab] = useState<ReportSubTab>('overview');
  const [reportYear, setReportYear] = useState<number>(() => new Date().getFullYear());
  const [importOpen, setImportOpen] = useState(false);
  const [storageModalOpen, setStorageModalOpen] = useState(false);
  const [editorState, setEditorState] = useState<{
    open: boolean;
    transaction: Transaction | null;
    title?: string;
  }>({ open: false, transaction: null });
  const [drillDown, setDrillDown] = useState<DrillDownContext | null>(null);
  const [autoCatPreviewOpen, setAutoCatPreviewOpen] = useState(false);

  // Confirmation Dialog State
  const [confirmClearStorageOpen, setConfirmClearStorageOpen] = useState(false);
  const [pendingBulkDeleteIds, setPendingBulkDeleteIds] = useState<string[] | null>(null);
  const [pendingConfigUpdate, setPendingConfigUpdate] = useState<{
    sourceLabel: string;
    categories: Category[];
    rules: CategorizationRule[];
  } | null>(null);

  const handleAfterClearStorage = useCallback(() => {
    setDrillDown(null);
    setActiveTab('report');
    setStorageModalOpen(false);
    setConfirmClearStorageOpen(false);
  }, []);

  const {
    isHydratingStorage,
    showWelcome,
    welcomeNotice,
    isDark,
    handleToggleDark,
    ledger,
    undoStack,
    localFileInputRef,
    localFileHandle,
    localFileName,
    localFileSavedAt,
    hasUnsavedFileChanges,
    browserSavedAt,
    isFileBusy,
    storageError,
    clearStorageError,
    isClearingStorage,
    handleGetStarted,
    clearBrowserStorage,
    requestLoadFromFile,
    handleLocalFileInputChange,
    handleSaveToLocalFile,
    updateLedger,
    handleUndo,
  } = useLedgerPersistence({
    showToast,
    onAfterClearStorage: handleAfterClearStorage,
  });

  const closeStorageModal = useCallback(() => {
    setStorageModalOpen(false);
  }, []);

  const handleConfirmClearBrowserStorage = async () => {
    const cleared = await clearBrowserStorage();
    if (!cleared) {
      setConfirmClearStorageOpen(false);
    }
  };

  // Import handler (chunked to keep UI responsive for 14k+ rows)
  const handleImportRows = async (
    rows: ParsedImportRow[],
    xhbConfig?: { categories: Category[]; rules: CategorizationRule[] },
    onProgress?: ImportProgressCallback
  ) => {
    const total = rows.length;
    const newTxs: Transaction[] = new Array(total);
    let sliceStart = performance.now();

    onProgress?.({
      phase: `Adding ${total.toLocaleString()} transactions to ledger…`,
      processed: 0,
      total,
      percent: 0,
    });

    for (let i = 0; i < total; i += 1) {
      const r = rows[i];
      newTxs[i] = {
        id: generateId('tx'),
        date: r.date,
        description: r.description,
        originalDescription: r.originalDescription,
        amount: r.amount,
        account: r.account,
        categoryId: r.suggestedCategoryId,
        notes: '',
        source: r.source,
        importHash: r.importHash,
        autoMatchedRuleId: r.matchedRuleId,
      };

      if ((i & 255) === 255 && performance.now() - sliceStart >= SLICE_BUDGET_MS) {
        onProgress?.({
          phase: `Adding ${total.toLocaleString()} transactions to ledger…`,
          processed: i + 1,
          total,
          percent: Math.min(95, Math.round(((i + 1) / total) * 95)),
        });
        await yieldToMain();
        sliceStart = performance.now();
      }
    }

    onProgress?.({
      phase: 'Finalizing ledger view…',
      processed: total,
      total,
      percent: 98,
    });
    await yieldToMain();

    updateLedger(
      (prev) => {
        const mergedCategories = xhbConfig?.categories?.length
          ? xhbConfig.categories
          : prev.categories;
        const mergedRules = xhbConfig?.rules?.length ? xhbConfig.rules : prev.rules;
        return {
          ...prev,
          categories: mergedCategories,
          rules: mergedRules,
          transactions:
            prev.transactions.length === 0 ? newTxs : newTxs.concat(prev.transactions),
        };
      },
      `Import ${newTxs.length.toLocaleString()} transaction${newTxs.length === 1 ? '' : 's'}`
    );

    onProgress?.({
      phase: 'Done',
      processed: total,
      total,
      percent: 100,
    });

    const extraMsg = xhbConfig?.categories?.length ? ' and synchronized categories' : '';
    showToast(`Imported ${newTxs.length.toLocaleString()} transaction(s)${extraMsg}`, true);
    setActiveTab('transactions');
  };

  // Transaction CRUD
  const handleQuickCategorize = (txId: string, categoryId: string | null) => {
    updateLedger(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          tx.id === txId ? { ...tx, categoryId, autoMatchedRuleId: undefined } : tx
        ),
      }),
      'Change transaction category'
    );
    showToast('Transaction category updated', true);
  };

  const handleBulkCategorize = (txIds: string[], categoryId: string | null) => {
    const idSet = new Set(txIds);
    updateLedger(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          idSet.has(tx.id) ? { ...tx, categoryId, autoMatchedRuleId: undefined } : tx
        ),
      }),
      `Categorize ${txIds.length} transaction${txIds.length === 1 ? '' : 's'}`
    );
    showToast(`Categorized ${txIds.length} transaction(s)`, true);
  };

  const handleBulkSetFlow = (txIds: string[], direction: 'income' | 'expense') => {
    const idSet = new Set(txIds);
    updateLedger(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) => {
          if (!idSet.has(tx.id)) return tx;
          const absAmount = Math.abs(tx.amount);
          return {
            ...tx,
            amount: direction === 'income' ? absAmount : -absAmount,
          };
        }),
      }),
      `Mark ${txIds.length} transaction${txIds.length === 1 ? '' : 's'} as ${direction}`
    );
    showToast(`Updated ${txIds.length} transaction(s) to ${direction}`, true);
  };

  const handleBulkSetAccount = (txIds: string[], account: string) => {
    const trimmed = account.trim();
    if (!trimmed) return;
    const idSet = new Set(txIds);
    updateLedger(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          idSet.has(tx.id) ? { ...tx, account: trimmed } : tx
        ),
      }),
      `Assign account to ${txIds.length} transaction${txIds.length === 1 ? '' : 's'}`
    );
    showToast(`Updated account for ${txIds.length} transaction(s)`, true);
  };

  const handleBulkSetNote = (txIds: string[], note: string) => {
    const trimmed = note.trim();
    const idSet = new Set(txIds);
    updateLedger(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          idSet.has(tx.id) ? { ...tx, notes: trimmed } : tx
        ),
      }),
      trimmed
        ? `Set note on ${txIds.length} transaction${txIds.length === 1 ? '' : 's'}`
        : `Clear note on ${txIds.length} transaction${txIds.length === 1 ? '' : 's'}`
    );
    showToast(
      trimmed
        ? `Updated note for ${txIds.length} transaction(s)`
        : `Cleared note for ${txIds.length} transaction(s)`,
      true
    );
  };

  const handleConfirmBulkDelete = () => {
    if (!pendingBulkDeleteIds) return;
    const idSet = new Set(pendingBulkDeleteIds);
    const count = pendingBulkDeleteIds.length;
    updateLedger(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.filter((tx) => !idSet.has(tx.id)),
      }),
      `Delete ${count} transaction${count === 1 ? '' : 's'}`
    );
    showToast(`Deleted ${count} transaction(s)`, true);
    setPendingBulkDeleteIds(null);
  };

  const handleSaveTransaction = (
    data: Omit<Transaction, 'id' | 'importHash' | 'source' | 'originalDescription'>,
    existingId?: string
  ) => {
    if (existingId) {
      updateLedger(
        (prev) => ({
          ...prev,
          transactions: prev.transactions.map((tx) =>
            tx.id === existingId ? { ...tx, ...data } : tx
          ),
        }),
        'Update transaction'
      );
      showToast('Transaction updated', true);
    } else {
      const created: Transaction = {
        ...data,
        id: generateId('tx'),
        originalDescription: data.description,
        source: 'manual',
        importHash: createImportHash(data.date, data.amount, data.description),
      };
      updateLedger(
        (prev) => ({
          ...prev,
          transactions: [created, ...prev.transactions],
        }),
        'Add transaction'
      );
      showToast('Transaction added', true);
    }
  };

  const handleDeleteTransaction = (id: string) => {
    updateLedger(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.filter((tx) => tx.id !== id),
      }),
      'Delete transaction'
    );
    showToast('Transaction deleted', true);
  };

  // Rules CRUD
  const handleAddRule = (rule: CategorizationRule) => {
    updateLedger((prev) => ({ ...prev, rules: [...prev.rules, rule] }), 'Add keyword rule');
    showToast('Keyword rule added', true);
  };

  const handleUpdateRule = (rule: CategorizationRule) => {
    updateLedger(
      (prev) => ({
        ...prev,
        rules: prev.rules.map((r) => (r.id === rule.id ? rule : r)),
      }),
      'Update keyword rule'
    );
    showToast('Keyword rule updated', true);
  };

  const handleDeleteRule = (ruleId: string) => {
    updateLedger(
      (prev) => ({
        ...prev,
        rules: prev.rules.filter((r) => r.id !== ruleId),
      }),
      'Delete keyword rule'
    );
    showToast('Keyword rule deleted', true);
  };

  const handleMoveRule = (ruleId: string, direction: 'up' | 'down' | 'top' | 'bottom') => {
    updateLedger((prev) => {
      const sorted = [...prev.rules].sort((a, b) => a.priority - b.priority);
      const idx = sorted.findIndex((r) => r.id === ruleId);
      if (idx < 0) return prev;

      if (direction === 'top') {
        if (idx === 0) return prev;
        const [item] = sorted.splice(idx, 1);
        sorted.unshift(item);
      } else if (direction === 'bottom') {
        if (idx === sorted.length - 1) return prev;
        const [item] = sorted.splice(idx, 1);
        sorted.push(item);
      } else {
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= sorted.length) return prev;
        [sorted[idx], sorted[targetIdx]] = [sorted[targetIdx], sorted[idx]];
      }

      return {
        ...prev,
        rules: sorted.map((r, i) => ({ ...r, priority: i + 1 })),
      };
    }, 'Reorder keyword rules');
  };

  const handleApplyRules = (overwriteExisting = false): number => {
    const res = applyRulesToTransactions(
      ledger.transactions,
      ledger.rules,
      ledger.categories,
      overwriteExisting
    );
    if (res.matchedCount > 0) {
      updateLedger(
        (prev) => ({
          ...prev,
          transactions: res.updated,
        }),
        `Auto-categorize ${res.matchedCount} transaction${res.matchedCount === 1 ? '' : 's'}`
      );
      showToast(`Auto-categorized ${res.matchedCount} transaction(s)`, true);
    } else {
      showToast('No uncategorized transactions matched active rules');
    }
    return res.matchedCount;
  };

  const handleCreateRuleFromTransaction = (
    keyword: string,
    categoryId: string,
    appliesTo: 'expense' | 'income' | 'all'
  ) => {
    const maxPriority = ledger.rules.reduce((m, r) => Math.max(m, r.priority), 0);
    const newRule: CategorizationRule = {
      id: generateId('rule'),
      keyword,
      matchType: 'contains',
      appliesTo,
      categoryId,
      priority: maxPriority + 1,
      enabled: true,
    };
    const nextRules = [...ledger.rules, newRule];
    const applied = applyRulesToTransactions(
      ledger.transactions,
      nextRules,
      ledger.categories,
      false
    );
    updateLedger(
      (prev) => ({
        ...prev,
        rules: nextRules,
        transactions: applied.updated,
      }),
      'Create keyword rule'
    );
    showToast(`Rule saved (${applied.matchedCount} additional matched)`, true);
  };

  // Categories CRUD
  const handleAddCategory = (category: Category) => {
    updateLedger(
      (prev) => ({ ...prev, categories: [...prev.categories, category] }),
      `Add category "${category.name}"`
    );
    showToast(`Added category "${category.name}"`, true);
  };

  const handleUpdateCategory = (category: Category) => {
    updateLedger(
      (prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === category.id ? category : c)),
      }),
      `Rename category "${category.name}"`
    );
    showToast(`Updated category "${category.name}"`, true);
  };

  const handleDeleteCategory = (categoryId: string, reassignToId: string | null) => {
    updateLedger((prev) => {
      const childIds = new Set(
        prev.categories.filter((c) => c.parentId === categoryId).map((c) => c.id)
      );
      return {
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId && !childIds.has(c.id)),
        transactions: prev.transactions.map((tx) =>
          tx.categoryId === categoryId || (tx.categoryId && childIds.has(tx.categoryId))
            ? { ...tx, categoryId: reassignToId }
            : tx
        ),
        rules: prev.rules.filter(
          (r) => r.categoryId !== categoryId && !childIds.has(r.categoryId)
        ),
      };
    }, 'Delete category');
    showToast('Category removed', true);
  };

  const handleImportHomeBankFile = async (file: File) => {
    try {
      const xmlText = await file.text();
      const parsed = parseHomeBankXhbCategoriesAndRules(xmlText);
      setPendingConfigUpdate({
        sourceLabel: file.name,
        categories: parsed.categories,
        rules: parsed.rules,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to parse HomeBank .xhb file.');
    }
  };

  const handleRequestRestoreDefaults = () => {
    setPendingConfigUpdate({
      sourceLabel: 'built-in HomeBank defaults',
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      rules: DEFAULT_RULES.map((r) => ({ ...r })),
    });
  };

  const handleConfirmConfigUpdate = () => {
    if (!pendingConfigUpdate) return;
    const { categories: nextCategories, rules: nextRules, sourceLabel } = pendingConfigUpdate;
    const nextCatIds = new Set(nextCategories.map((c) => c.id));
    const nextCatByName = new Map(
      nextCategories.map((c) => [`${c.type}:${c.name.trim().toLowerCase()}`, c.id])
    );

    updateLedger((prev) => {
      const prevCatMap = new Map(prev.categories.map((c) => [c.id, c]));
      const remappedTransactions = prev.transactions.map((tx) => {
        if (!tx.categoryId || nextCatIds.has(tx.categoryId)) {
          return tx;
        }
        const oldCat = prevCatMap.get(tx.categoryId);
        const mappedId = oldCat
          ? nextCatByName.get(`${oldCat.type}:${oldCat.name.trim().toLowerCase()}`) ?? null
          : null;
        return { ...tx, categoryId: mappedId };
      });

      return {
        ...prev,
        categories: nextCategories,
        rules: nextRules,
        transactions: remappedTransactions,
      };
    }, `Load categories & rules from ${sourceLabel}`);

    setPendingConfigUpdate(null);
    showToast(
      `Loaded ${nextCategories.length} categories & ${nextRules.length} rules from ${sourceLabel}`,
      true
    );
  };

  const handleRenameAccount = (oldName: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed || trimmed === oldName) return;

    let affectedCount = 0;
    updateLedger(
      (prev) => {
        const nextTxs = prev.transactions.map((tx) => {
          const acct = tx.account?.trim() || 'Uncategorized Account';
          if (acct === oldName) {
            affectedCount += 1;
            return { ...tx, account: trimmed };
          }
          return tx;
        });
        const nextClosed = (prev.closedAccounts ?? []).map((a) => (a === oldName ? trimmed : a));
        const dedupedClosed = Array.from(new Set(nextClosed));
        const nextTypes: Record<string, AccountType> = { ...(prev.accountTypes ?? {}) };
        if (nextTypes[oldName]) {
          if (!nextTypes[trimmed]) {
            nextTypes[trimmed] = nextTypes[oldName];
          }
          delete nextTypes[oldName];
        }
        return {
          ...prev,
          transactions: nextTxs,
          closedAccounts: dedupedClosed,
          accountTypes: nextTypes,
        };
      },
      `Rename account "${oldName}" to "${trimmed}"`
    );

    showToast(
      `Renamed account "${oldName}" to "${trimmed}" (${affectedCount.toLocaleString()} transaction${affectedCount === 1 ? '' : 's'} updated)`,
      true
    );
  };

  // Derived values
  const accountsList = useMemo(() => {
    const set = new Set<string>();
    for (const tx of ledger.transactions) {
      if (tx.account?.trim()) set.add(tx.account.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [ledger.transactions]);

  const ledgerAccounts = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < ledger.transactions.length; i += 1) {
      const acct = ledger.transactions[i].account?.trim() || 'Uncategorized Account';
      set.add(acct);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [ledger.transactions]);

  const closedAccountsList = useMemo(() => ledger.closedAccounts ?? [], [ledger.closedAccounts]);

  const accountTypesMap = useMemo<Record<string, AccountType>>(
    () => ledger.accountTypes ?? {},
    [ledger.accountTypes]
  );

  const handleSetAccountType = (account: string, type: AccountType | null) => {
    const label = getAccountTypeLabel(type);
    updateLedger(
      (prev) => {
        const nextTypes: Record<string, AccountType> = { ...(prev.accountTypes ?? {}) };
        if (type) {
          nextTypes[account] = type;
        } else {
          delete nextTypes[account];
        }
        return {
          ...prev,
          accountTypes: nextTypes,
        };
      },
      label
        ? `Set account "${account}" type to ${label}`
        : `Clear account type for "${account}"`
    );

    showToast(
      label ? `Set "${account}" as ${label}` : `Cleared type for "${account}"`,
      true
    );
  };

  const handleToggleAccountClosed = (account: string) => {
    const isClosed = closedAccountsList.includes(account);
    const nextClosed = isClosed
      ? closedAccountsList.filter((a) => a !== account)
      : [...closedAccountsList, account];

    updateLedger(
      (prev) => ({
        ...prev,
        closedAccounts: nextClosed,
      }),
      isClosed ? `Reopen account "${account}"` : `Close account "${account}"`
    );

    showToast(
      isClosed ? `Reopened account "${account}"` : `Marked account "${account}" as closed`,
      true
    );
  };

  const uncategorizedCount = useMemo(
    () => ledger.transactions.filter((t) => !t.categoryId).length,
    [ledger.transactions]
  );

  const { availableYears, transactionsByYear } = useMemo(() => {
    const byYear = new Map<number, Transaction[]>();
    for (let i = 0; i < ledger.transactions.length; i += 1) {
      const tx = ledger.transactions[i];
      const y = Number(tx.date.slice(0, 4));
      if (Number.isNaN(y) || y <= 0) continue;
      let bucket = byYear.get(y);
      if (!bucket) {
        bucket = [];
        byYear.set(y, bucket);
      }
      bucket.push(tx);
    }
    const years = Array.from(byYear.keys()).sort((a, b) => b - a);
    if (years.length === 0) {
      years.push(new Date().getFullYear());
    }
    return { availableYears: years, transactionsByYear: byYear };
  }, [ledger.transactions]);

  const activeReportYear = availableYears.includes(reportYear) ? reportYear : availableYears[0];

  const activeYearTransactions = useMemo(
    () => transactionsByYear.get(activeReportYear) ?? [],
    [transactionsByYear, activeReportYear]
  );

  const drillDownTransactions = useMemo(
    () =>
      filterDrillDownTransactions(
        drillDown,
        ledger.transactions,
        ledger.categories,
        transactionsByYear
      ),
    [drillDown, ledger.transactions, ledger.categories, transactionsByYear]
  );

  const lastUndoLabel = undoStack.length > 0 ? undoStack[undoStack.length - 1].label : undefined;

  return (
    <>
      <input
        ref={localFileInputRef}
        type="file"
        accept=".ccf.json"
        className="hidden"
        onChange={(e) => void handleLocalFileInputChange(e, closeStorageModal)}
      />

      {isHydratingStorage || showWelcome ? (
        <WelcomeView
          isHydratingStorage={isHydratingStorage}
          isLoadingFile={isFileBusy}
          notice={welcomeNotice}
          onLoadFromFile={() => void requestLoadFromFile(closeStorageModal)}
          onGetStarted={handleGetStarted}
        />
      ) : (
        <div className="min-h-screen bg-[#F6F8F9] dark:bg-[#0D1114] text-slate-900 dark:text-slate-100 flex">
          <AppSidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            uncategorizedCount={uncategorizedCount}
            undoCount={undoStack.length}
            lastUndoLabel={lastUndoLabel}
            isFileBusy={isFileBusy}
            localFileName={localFileName}
            hasUnsavedFileChanges={hasUnsavedFileChanges}
            isDark={isDark}
            onAddExpense={() => setEditorState({ open: true, transaction: null, title: 'New Expense' })}
            onOpenImport={() => setImportOpen(true)}
            onUndo={handleUndo}
            onRequestLoadFromFile={() => void requestLoadFromFile(closeStorageModal)}
            onSaveToLocalFile={() => void handleSaveToLocalFile(undefined, false)}
            onOpenStorageModal={() => setStorageModalOpen(true)}
            onToggleDark={handleToggleDark}
          />

          <div className="flex-1 lg:pl-56 flex flex-col min-w-0">
            <MobileTopBar
              undoCount={undoStack.length}
              lastUndoLabel={lastUndoLabel}
              hasUnsavedFileChanges={hasUnsavedFileChanges}
              isDark={isDark}
              onUndo={handleUndo}
              onAddExpense={() => setEditorState({ open: true, transaction: null, title: 'New Expense' })}
              onOpenImport={() => setImportOpen(true)}
              onOpenStorageModal={() => setStorageModalOpen(true)}
              onToggleDark={handleToggleDark}
            />

            <main className="flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-4 lg:px-5 py-3.5 pb-20 lg:pb-6 space-y-3.5">
              {storageError && (
                <div
                  role="alert"
                  className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-red-700 dark:text-red-300"
                >
                  <span className="flex-1 min-w-[200px]">{storageError}</span>
                  <button
                    type="button"
                    onClick={clearStorageError}
                    className="text-xs font-medium opacity-80 hover:opacity-100 shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {activeTab === 'report' && (
                <AnnualReportView
                  yearTransactions={activeYearTransactions}
                  transactionsByYear={transactionsByYear}
                  allAccounts={ledgerAccounts}
                  closedAccounts={closedAccountsList}
                  accountTypes={accountTypesMap}
                  hasTransactions={ledger.transactions.length > 0}
                  availableYears={availableYears}
                  selectedYear={activeReportYear}
                  onSelectYear={setReportYear}
                  categories={ledger.categories}
                  currency={ledger.currency}
                  onDrillDown={setDrillDown}
                  onOpenImport={() => setImportOpen(true)}
                  onGoToUncategorized={() => setActiveTab('transactions')}
                  onEditTransaction={(tx) => setEditorState({ open: true, transaction: tx })}
                  reportSubTab={reportSubTab}
                  onSelectReportSubTab={setReportSubTab}
                />
              )}

              {activeTab === 'transactions' && (
                <TransactionsView
                  transactions={ledger.transactions}
                  categories={ledger.categories}
                  accounts={accountsList}
                  currency={ledger.currency}
                  onQuickCategorize={handleQuickCategorize}
                  onBulkCategorize={handleBulkCategorize}
                  onBulkSetFlow={handleBulkSetFlow}
                  onBulkSetAccount={handleBulkSetAccount}
                  onBulkSetNote={handleBulkSetNote}
                  onBulkDelete={(ids) => setPendingBulkDeleteIds(ids)}
                  onEditTransaction={(tx) => setEditorState({ open: true, transaction: tx })}
                  onAddTransaction={() => setEditorState({ open: true, transaction: null })}
                  onOpenImport={() => setImportOpen(true)}
                  onRunAutoCategorize={() => setAutoCatPreviewOpen(true)}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  categories={ledger.categories}
                  rules={ledger.rules}
                  transactions={ledger.transactions}
                  allAccounts={ledgerAccounts}
                  closedAccounts={closedAccountsList}
                  accountTypes={accountTypesMap}
                  currency={ledger.currency}
                  onAddCategory={handleAddCategory}
                  onUpdateCategory={handleUpdateCategory}
                  onDeleteCategory={handleDeleteCategory}
                  onAddRule={handleAddRule}
                  onUpdateRule={handleUpdateRule}
                  onDeleteRule={handleDeleteRule}
                  onMoveRule={handleMoveRule}
                  onApplyRules={handleApplyRules}
                  onImportHomeBankFile={handleImportHomeBankFile}
                  onRestoreDefaults={handleRequestRestoreDefaults}
                  onRenameAccount={handleRenameAccount}
                  onSetAccountType={handleSetAccountType}
                  onToggleAccountClosed={handleToggleAccountClosed}
                  onViewAccountTransactions={(account) => {
                    setActiveTab('transactions');
                    setDrillDown({
                      title: account,
                      subtitle: 'All Transactions',
                      year: 'all',
                      month: null,
                      account,
                      categoryId: null,
                    });
                  }}
                />
              )}
            </main>

            <MobileBottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
          </div>

          {/* Modals & Drawers */}
          <ImportModal
            open={importOpen}
            currency={ledger.currency}
            categories={ledger.categories}
            rules={ledger.rules}
            existingTransactions={ledger.transactions}
            onClose={() => setImportOpen(false)}
            onImport={handleImportRows}
          />

          <TransactionEditorModal
            open={editorState.open}
            transaction={editorState.transaction}
            title={editorState.title}
            categories={ledger.categories}
            accounts={accountsList}
            onClose={() => setEditorState({ open: false, transaction: null })}
            onSave={handleSaveTransaction}
            onDelete={handleDeleteTransaction}
            onCreateRuleFromTransaction={handleCreateRuleFromTransaction}
          />

          <DrillDownSheet
            context={drillDown}
            transactions={drillDownTransactions}
            categories={ledger.categories}
            currency={ledger.currency}
            onClose={() => setDrillDown(null)}
            onQuickCategorize={handleQuickCategorize}
            onEditTransaction={(tx) => setEditorState({ open: true, transaction: tx })}
          />

          <AutoCategorizeConfirmModal
            open={autoCatPreviewOpen}
            transactions={ledger.transactions}
            rules={ledger.rules}
            categories={ledger.categories}
            currency={ledger.currency}
            onClose={() => setAutoCatPreviewOpen(false)}
            onConfirm={(updatedTransactions, matchedCount) => {
              updateLedger(
                (prev) => ({
                  ...prev,
                  transactions: updatedTransactions,
                }),
                `Auto-categorize ${matchedCount} transaction${matchedCount === 1 ? '' : 's'}`
              );
              setAutoCatPreviewOpen(false);
              showToast(`Auto-categorized ${matchedCount} transaction(s)`, true);
            }}
          />

          <StorageModal
            open={storageModalOpen}
            browserSavedAt={browserSavedAt}
            localFileName={localFileName}
            localFileSavedAt={localFileSavedAt}
            hasLocalFileHandle={Boolean(localFileHandle)}
            hasUnsavedFileChanges={hasUnsavedFileChanges}
            isFileBusy={isFileBusy}
            ledger={ledger}
            onClose={() => setStorageModalOpen(false)}
            onLoadFromFile={() => void requestLoadFromFile(closeStorageModal)}
            onSaveToFile={handleSaveToLocalFile}
            onRequestClearBrowserStorage={() => {
              setStorageModalOpen(false);
              setConfirmClearStorageOpen(true);
            }}
            onChangeCurrency={(currency) => {
              updateLedger((prev) => ({ ...prev, currency }), `Change currency to ${currency}`);
              showToast(`Currency changed to ${currency}`, true);
            }}
          />

          <ConfirmDialog
            open={confirmClearStorageOpen}
            title="Clear all browser storage?"
            description="This removes your saved ledger, categories, keyword rules, and preferences from this browser. Any CCF Data Files (.ccf.json) saved on your computer will remain untouched."
            details={[
              `${ledger.transactions.length.toLocaleString()} transaction(s) in browser`,
              `${ledger.categories.length} category entries`,
              `${ledger.rules.length} keyword rule(s)`,
            ]}
            confirmLabel="Clear Browser Storage"
            destructive
            isBusy={isClearingStorage}
            onConfirm={handleConfirmClearBrowserStorage}
            onCancel={() => setConfirmClearStorageOpen(false)}
          />

          <ConfirmDialog
            open={pendingBulkDeleteIds !== null}
            title={`Delete ${pendingBulkDeleteIds?.length ?? 0} transaction(s)?`}
            description="These transactions will be removed from your ledger. You can undo right away or restore from a saved CCF Data File (.ccf.json) backup."
            confirmLabel="Delete Transactions"
            destructive
            onConfirm={handleConfirmBulkDelete}
            onCancel={() => setPendingBulkDeleteIds(null)}
          />

          <ConfirmDialog
            open={pendingConfigUpdate !== null}
            title={`Replace categories & rules from ${pendingConfigUpdate?.sourceLabel ?? 'file'}?`}
            description="This updates your categories and auto-categorization rules while keeping your transactions intact. Matching category names will stay linked, and changes save automatically in your browser."
            details={
              pendingConfigUpdate
                ? [
                    `${pendingConfigUpdate.categories.length} category entries`,
                    `${pendingConfigUpdate.rules.length} keyword rules`,
                    `${ledger.transactions.length} existing transaction(s) preserved`,
                  ]
                : undefined
            }
            confirmLabel="Apply Categories & Rules"
            onConfirm={handleConfirmConfigUpdate}
            onCancel={() => setPendingConfigUpdate(null)}
          />
        </div>
      )}

      {/* Subtle Transient Toast with Optional Undo */}
      {toastState && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium pl-4 pr-3 py-2.5 rounded-xl shadow-lg flex items-center gap-3"
        >
          <span>{toastState.message}</span>
          {toastState.canUndo && undoStack.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              className="px-2 py-0.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
            >
              <Undo2 className="w-3 h-3" />
              Undo
            </button>
          )}
        </div>
      )}
    </>
  );
}
