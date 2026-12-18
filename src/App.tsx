import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Cloud,
  FolderOpen,
  FolderTree,
  HardDrive,
  Landmark,
  ListFilter,
  Moon,
  RefreshCw,
  Save,
  Settings,
  Sun,
  Table2,
  Undo2,
  Upload,
} from 'lucide-react';
import { AnnualReportView, ReportSubTab } from './components/AnnualReportView';
import { AuthGate } from './components/AuthGate';
import { AutoCategorizeConfirmModal } from './components/AutoCategorizeConfirmModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DrillDownSheet } from './components/DrillDownSheet';
import { DriveSyncModal } from './components/DriveSyncModal';
import { ImportModal } from './components/ImportModal';
import { SettingsView } from './components/SettingsView';
import { TransactionEditorModal } from './components/TransactionEditorModal';
import { TransactionsView } from './components/TransactionsView';
import {
  clearInMemoryToken,
  googleSignIn,
  initAuth,
  logout,
  UserProfile,
} from './services/auth';
import {
  DEFAULT_LEDGER_FILENAME,
  DriveAuthError,
  DriveSaveProgress,
  getLedgerVersions,
  isBackupLedgerFilename,
  listLedgerFiles,
  loadLedgerFile,
  MAX_LEDGER_VERSIONS,
  saveLedgerWithHistory,
} from './services/drive';
import {
  canUseNativeOpenPicker,
  LoadedLocalFileResult,
  LocalFileHandle,
  openLedgerWithNativePicker,
  parseLedgerFromFile,
  saveLedgerToLocalFile,
} from './services/localFile';
import {
  AccountType,
  CategorizationRule,
  Category,
  DrillDownContext,
  DriveFileMeta,
  LedgerDocument,
  ParsedImportRow,
  Transaction,
} from './types/finance';
import { applyRulesToTransactions } from './utils/categorizer';
import {
  createEmptyLedger,
  DEFAULT_CATEGORIES,
  DEFAULT_RULES,
  generateId,
  getAccountTypeLabel,
} from './utils/defaults';
import { parseHomeBankXhbCategoriesAndRules } from './utils/homebank';
import {
  createImportHash,
  ImportProgressCallback,
  yieldToMain,
} from './utils/importers';

type NavTab = 'report' | 'transactions' | 'settings';

const MAX_UNDO_HISTORY = 25;

interface UndoEntry {
  snapshot: LedgerDocument;
  label: string;
}

export default function App() {
  // Auth state (token strictly in memory)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Theme
  const [isDark, setIsDark] = useState(false);

  // Navigation & Modals
  const [activeTab, setActiveTab] = useState<NavTab>('report');
  const [reportSubTab, setReportSubTab] = useState<ReportSubTab>('overview');
  const [reportYear, setReportYear] = useState<number>(() => new Date().getFullYear());
  const [importOpen, setImportOpen] = useState(false);
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [editorState, setEditorState] = useState<{
    open: boolean;
    transaction: Transaction | null;
  }>({ open: false, transaction: null });
  const [drillDown, setDrillDown] = useState<DrillDownContext | null>(null);
  const [autoCatPreviewOpen, setAutoCatPreviewOpen] = useState(false);

  // In-memory Ledger & Drive Sync State
  const [ledger, setLedger] = useState<LedgerDocument>(() => createEmptyLedger('CAD'));
  const ledgerRef = useRef<LedgerDocument>(ledger);
  ledgerRef.current = ledger;
  const savedLedgerRef = useRef<LedgerDocument | null>(null);
  const savedLocalLedgerRef = useRef<LedgerDocument | null>(null);
  const localFileInputRef = useRef<HTMLInputElement | null>(null);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const undoStackRef = useRef<UndoEntry[]>([]);
  undoStackRef.current = undoStack;
  const [driveFile, setDriveFile] = useState<DriveFileMeta | null>(null);
  const [driveVersions, setDriveVersions] = useState<DriveFileMeta[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [localFileHandle, setLocalFileHandle] = useState<LocalFileHandle | null>(null);
  const [localFileName, setLocalFileName] = useState<string | null>(null);
  const [localFileSavedAt, setLocalFileSavedAt] = useState<string | null>(null);
  const [hasUnsavedLocalChanges, setHasUnsavedLocalChanges] = useState(false);
  const [isFileBusy, setIsFileBusy] = useState(false);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [isSavingDrive, setIsSavingDrive] = useState(false);
  const [saveDriveProgress, setSaveDriveProgress] = useState<DriveSaveProgress | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [toastState, setToastState] = useState<{ message: string; canUndo?: boolean } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Confirmation Dialog State
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [pendingBulkDeleteIds, setPendingBulkDeleteIds] = useState<string[] | null>(null);
  const [pendingConfigUpdate, setPendingConfigUpdate] = useState<{
    sourceLabel: string;
    categories: Category[];
    rules: CategorizationRule[];
  } | null>(null);
  const hasInitialLoadedRef = useRef(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Warn user if closing/refreshing with unsaved in-memory changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const hasPending = token ? hasUnsavedChanges : hasUnsavedLocalChanges;
      if (hasPending && !needsAuth) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [token, hasUnsavedChanges, hasUnsavedLocalChanges, needsAuth]);

  const showToast = useCallback((message: string, canUndo = false) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastState({ message, canUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToastState(null);
      toastTimerRef.current = null;
    }, canUndo ? 4500 : 3200);
  }, []);

  const loadFromDrive = useCallback(async (accessToken: string) => {
    setIsLoadingDrive(true);
    setDriveError(null);
    try {
      const files = await listLedgerFiles(accessToken);
      const primary =
        files.find((f) => f.name === DEFAULT_LEDGER_FILENAME) ??
        files.find((f) => !isBackupLedgerFilename(f.name)) ??
        files[0] ??
        null;

      setDriveVersions(getLedgerVersions(files, primary));

      if (primary) {
        const loaded = await loadLedgerFile(accessToken, primary.id);
        savedLedgerRef.current = loaded;
        ledgerRef.current = loaded;
        setLedger(loaded);
        undoStackRef.current = [];
        setUndoStack([]);
        setDriveFile(primary);
        setHasUnsavedChanges(false);
      } else {
        const empty = createEmptyLedger('CAD');
        savedLedgerRef.current = empty;
        ledgerRef.current = empty;
        setLedger(empty);
        undoStackRef.current = [];
        setUndoStack([]);
        setDriveFile(null);
        setHasUnsavedChanges(false);
      }
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearInMemoryToken();
        setToken(null);
        setNeedsAuth(true);
        hasInitialLoadedRef.current = false;
        setAuthNotice(err.message);
      } else {
        setDriveError(
          err instanceof Error ? err.message : 'Unable to load your ledger from Google Drive.'
        );
      }
    } finally {
      setIsLoadingDrive(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        if (!hasInitialLoadedRef.current) {
          hasInitialLoadedRef.current = true;
          loadFromDrive(accessToken);
        }
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
        hasInitialLoadedRef.current = false;
      }
    );
    return unsubscribe;
  }, [loadFromDrive]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setDriveError(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
      hasInitialLoadedRef.current = true;
      await loadFromDrive(result.accessToken);
    } catch (err) {
      console.warn('Sign-in notice:', err);
      const msg =
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.';
      setAuthNotice(msg);
      if (!needsAuth) {
        setDriveError(msg);
        showToast(msg);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    hasInitialLoadedRef.current = false;
    await logout();
    const empty = createEmptyLedger('CAD');
    savedLedgerRef.current = null;
    savedLocalLedgerRef.current = null;
    ledgerRef.current = empty;
    undoStackRef.current = [];
    setUser(null);
    setToken(null);
    setDriveFile(null);
    setDriveVersions([]);
    setLocalFileHandle(null);
    setLocalFileName(null);
    setLocalFileSavedAt(null);
    setLedger(empty);
    setUndoStack([]);
    setHasUnsavedChanges(false);
    setHasUnsavedLocalChanges(false);
    setDriveModalOpen(false);
    setNeedsAuth(true);
  };

  const executeSaveToDrive = async () => {
    if (!token) {
      setConfirmSaveOpen(false);
      setNeedsAuth(true);
      setAuthNotice('Your Google session expired. Sign in again to save your ledger.');
      return;
    }
    setIsSavingDrive(true);
    setSaveDriveProgress({ phase: 'Starting Drive save…', percent: 5 });
    setDriveError(null);
    try {
      const snapshotToSave = ledgerRef.current;
      const { primary, versions } = await saveLedgerWithHistory(
        token,
        driveFile,
        snapshotToSave,
        MAX_LEDGER_VERSIONS,
        (prog) => setSaveDriveProgress(prog)
      );
      savedLedgerRef.current = snapshotToSave;
      setDriveFile(primary);
      setDriveVersions(versions);
      setHasUnsavedChanges(false);
      setConfirmSaveOpen(false);
      showToast(
        `Saved ${primary.name} to Google Drive (${versions.length} of ${MAX_LEDGER_VERSIONS} version${versions.length === 1 ? '' : 's'} kept)`
      );
    } catch (err) {
      setConfirmSaveOpen(false);
      if (err instanceof DriveAuthError) {
        clearInMemoryToken();
        setToken(null);
        setNeedsAuth(true);
        setAuthNotice(err.message);
      } else {
        setDriveError(
          err instanceof Error ? err.message : 'Failed to save file to Google Drive.'
        );
      }
    } finally {
      setIsSavingDrive(false);
      setSaveDriveProgress(null);
    }
  };

  const handleRestoreDriveVersion = async (versionFile: DriveFileMeta) => {
    if (!token) {
      setDriveModalOpen(false);
      setNeedsAuth(true);
      setAuthNotice('Your Google session expired. Sign in again to load a saved version.');
      return;
    }
    setIsLoadingDrive(true);
    setDriveError(null);
    setDriveModalOpen(false);
    try {
      const prev = ledgerRef.current;
      const loaded = await loadLedgerFile(token, versionFile.id);
      const nextStack = [
        ...undoStackRef.current.slice(-(MAX_UNDO_HISTORY - 1)),
        { snapshot: prev, label: 'Restore Drive version' },
      ];
      undoStackRef.current = nextStack;
      setUndoStack(nextStack);
      if (versionFile.id === driveFile?.id) {
        savedLedgerRef.current = loaded;
      } else {
        savedLedgerRef.current = null;
      }
      ledgerRef.current = loaded;
      setLedger(loaded);
      // Mark unsaved if restoring an older backup so user can review before saving as latest
      setHasUnsavedChanges(versionFile.id !== driveFile?.id);
      showToast(
        `Loaded version from ${versionFile.modifiedTime ? new Date(versionFile.modifiedTime).toLocaleString() : versionFile.name}`,
        true
      );
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearInMemoryToken();
        setToken(null);
        setNeedsAuth(true);
        setAuthNotice(err.message);
      } else {
        setDriveError(
          err instanceof Error ? err.message : 'Unable to load the selected Drive version.'
        );
      }
    } finally {
      setIsLoadingDrive(false);
    }
  };

  const applyLoadedLocalFile = useCallback(
    (result: LoadedLocalFileResult) => {
      const wasInAuthGate = needsAuth;
      if (!wasInAuthGate) {
        const prev = ledgerRef.current;
        const nextStack = [
          ...undoStackRef.current.slice(-(MAX_UNDO_HISTORY - 1)),
          { snapshot: prev, label: `Load ${result.fileName}` },
        ];
        undoStackRef.current = nextStack;
        setUndoStack(nextStack);
      } else {
        undoStackRef.current = [];
        setUndoStack([]);
      }

      ledgerRef.current = result.ledger;
      setLedger(result.ledger);
      setLocalFileHandle(result.fileHandle);
      setLocalFileName(result.fileName);
      setLocalFileSavedAt(null);
      savedLocalLedgerRef.current = result.ledger;
      setHasUnsavedLocalChanges(false);

      if (!token) {
        savedLedgerRef.current = result.ledger;
        setHasUnsavedChanges(false);
      } else {
        setHasUnsavedChanges(result.ledger !== savedLedgerRef.current);
      }

      setAuthNotice(null);
      setDriveError(null);
      setDriveModalOpen(false);
      setNeedsAuth(false);
      showToast(
        `Loaded ${result.fileName} (${result.ledger.transactions.length.toLocaleString()} tx)`,
        !wasInAuthGate
      );
    },
    [needsAuth, token, showToast]
  );

  const handleRequestLoadFromFile = useCallback(async () => {
    if (canUseNativeOpenPicker()) {
      setIsFileBusy(true);
      setAuthNotice(null);
      setDriveError(null);
      try {
        const result = await openLedgerWithNativePicker();
        if (result) {
          applyLoadedLocalFile(result);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (
          err instanceof DOMException &&
          (err.name === 'SecurityError' || err.name === 'NotAllowedError')
        ) {
          localFileInputRef.current?.click();
          return;
        }
        const msg = err instanceof Error ? err.message : 'Unable to load the selected file.';
        if (needsAuth) setAuthNotice(msg);
        else {
          setDriveError(msg);
          showToast(msg);
        }
      } finally {
        setIsFileBusy(false);
      }
      return;
    }

    localFileInputRef.current?.click();
  }, [applyLoadedLocalFile, needsAuth, showToast]);

  const handleLocalFileInputChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      setIsFileBusy(true);
      setAuthNotice(null);
      setDriveError(null);
      try {
        const parsed = await parseLedgerFromFile(file);
        applyLoadedLocalFile({
          ledger: parsed,
          fileName: file.name,
          fileHandle: null,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to read the selected file.';
        if (needsAuth) setAuthNotice(msg);
        else {
          setDriveError(msg);
          showToast(msg);
        }
      } finally {
        setIsFileBusy(false);
      }
    },
    [applyLoadedLocalFile, needsAuth, showToast]
  );

  const handleSaveToLocalFile = useCallback(
    async (customFileName?: string, forceSaveAs = false) => {
      setIsFileBusy(true);
      setDriveError(null);
      try {
        const snapshotToSave = ledgerRef.current;
        const suggested =
          customFileName || localFileName || driveFile?.name || DEFAULT_LEDGER_FILENAME;
        const result = await saveLedgerToLocalFile(snapshotToSave, {
          fileHandle: localFileHandle,
          suggestedName: suggested,
          forceSaveAs,
        });
        if (!result) return;

        setLocalFileHandle(result.fileHandle);
        setLocalFileName(result.fileName);
        setLocalFileSavedAt(result.savedAt);
        savedLocalLedgerRef.current = snapshotToSave;
        setHasUnsavedLocalChanges(false);

        if (!token) {
          savedLedgerRef.current = snapshotToSave;
          setHasUnsavedChanges(false);
        }

        showToast(
          result.method === 'handle'
            ? `Saved changes to ${result.fileName}`
            : `Saved ${result.fileName}`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save ledger to file.';
        setDriveError(msg);
        showToast(msg);
      } finally {
        setIsFileBusy(false);
      }
    },
    [localFileHandle, localFileName, driveFile, token, showToast]
  );

  // Ledger mutation helper (records undo snapshot)
  const updateLedger = useCallback(
    (updater: (prev: LedgerDocument) => LedgerDocument, label = 'Edit ledger') => {
      const prev = ledgerRef.current;
      const nextBody = updater(prev);
      if (nextBody === prev) return;
      const next: LedgerDocument = {
        ...nextBody,
        updatedAt: new Date().toISOString(),
      };
      const nextStack = [
        ...undoStackRef.current.slice(-(MAX_UNDO_HISTORY - 1)),
        { snapshot: prev, label },
      ];
      ledgerRef.current = next;
      undoStackRef.current = nextStack;
      setLedger(next);
      setUndoStack(nextStack);
      setHasUnsavedChanges(true);
      setHasUnsavedLocalChanges(true);
    },
    []
  );

  const handleUndo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const entry = stack[stack.length - 1];
    const nextStack = stack.slice(0, -1);
    undoStackRef.current = nextStack;
    ledgerRef.current = entry.snapshot;
    setUndoStack(nextStack);
    setLedger(entry.snapshot);
    setHasUnsavedChanges(entry.snapshot !== savedLedgerRef.current);
    setHasUnsavedLocalChanges(entry.snapshot !== savedLocalLedgerRef.current);
    showToast(`Undid: ${entry.label}`);
  }, [showToast]);

  // Global Ctrl+Z / Cmd+Z shortcut (ignored inside text inputs/selects)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      if (e.key.toLowerCase() !== 'z') return;

      const active = document.activeElement as HTMLElement | null;
      if (active) {
        const tag = active.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable) {
          return;
        }
      }

      if (needsAuth || isLoadingDrive || isSavingDrive || undoStackRef.current.length === 0) {
        return;
      }

      e.preventDefault();
      handleUndo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [needsAuth, isLoadingDrive, isSavingDrive, handleUndo]);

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

      if ((i & 255) === 255 && performance.now() - sliceStart >= 14) {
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
        const mergedRules = xhbConfig?.rules?.length
          ? xhbConfig.rules
          : prev.rules;
        return {
          ...prev,
          categories: mergedCategories,
          rules: mergedRules,
          transactions:
            prev.transactions.length === 0
              ? newTxs
              : newTxs.concat(prev.transactions),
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
    showToast(
      `Imported ${newTxs.length.toLocaleString()} transaction(s)${extraMsg} into memory`,
      true
    );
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
        categories: prev.categories.filter(
          (c) => c.id !== categoryId && !childIds.has(c.id)
        ),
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
      showToast(
        err instanceof Error ? err.message : 'Unable to parse HomeBank .xhb file.'
      );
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
        const nextClosed = (prev.closedAccounts ?? []).map((a) =>
          a === oldName ? trimmed : a
        );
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

  const closedAccountsList = useMemo(() => {
    return ledger.closedAccounts ?? [];
  }, [ledger.closedAccounts]);

  const accountTypesMap = useMemo<Record<string, AccountType>>(() => {
    return ledger.accountTypes ?? {};
  }, [ledger.accountTypes]);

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
      label
        ? `Set "${account}" as ${label}`
        : `Cleared type for "${account}"`,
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

  // Index transactions by year once so the report view and drill-down only touch 1 year at a time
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

  const activeReportYear = availableYears.includes(reportYear)
    ? reportYear
    : availableYears[0];

  const activeYearTransactions = useMemo(
    () => transactionsByYear.get(activeReportYear) ?? [],
    [transactionsByYear, activeReportYear]
  );

  // Drill-down filtered transactions
  const drillDownTransactions = useMemo(() => {
    if (!drillDown) return [];
    const catMap = new Map(ledger.categories.map((c) => [c.id, c]));

    // Precalculate category ID set outside the transaction filter loop
    let targetCategoryIds: Set<string> | null = null;
    let includeUncategorizedInMulti = false;

    if (drillDown.categoryIds && drillDown.categoryIds.length > 0) {
      const ids: string[] = [];
      for (const cid of drillDown.categoryIds) {
        if (cid === 'uncategorized') {
          includeUncategorizedInMulti = true;
          continue;
        }
        ids.push(cid);
        if (drillDown.includeChildren) {
          for (const c of ledger.categories) {
            if (c.parentId === cid) ids.push(c.id);
          }
        }
      }
      targetCategoryIds = new Set(ids);
    } else if (drillDown.categoryId && drillDown.categoryId !== 'uncategorized') {
      if (drillDown.includeChildren) {
        const ids = [drillDown.categoryId];
        for (const c of ledger.categories) {
          if (c.parentId === drillDown.categoryId) ids.push(c.id);
        }
        targetCategoryIds = new Set(ids);
      } else {
        targetCategoryIds = new Set([drillDown.categoryId]);
      }
    }

    const targetYear = drillDown.year && drillDown.year !== 'all' ? drillDown.year : null;
    const targetMonth = drillDown.month !== null && drillDown.month !== undefined ? drillDown.month : null;
    const targetMonthSet =
      drillDown.months && drillDown.months.length > 0 ? new Set(drillDown.months) : null;
    const sourceList =
      targetYear !== null
        ? transactionsByYear.get(targetYear) ?? []
        : ledger.transactions;

    const targetAccount =
      drillDown.account !== undefined && drillDown.account !== null ? drillDown.account : null;

    return sourceList
      .filter((tx) => {
        const txMonth = Number(tx.date.slice(5, 7)) - 1;
        if (targetMonthSet) {
          if (!targetMonthSet.has(txMonth)) return false;
        } else if (targetMonth !== null && txMonth !== targetMonth) {
          return false;
        }

        if (targetAccount !== null) {
          const acctName = tx.account?.trim() || 'Uncategorized Account';
          if (acctName !== targetAccount) return false;
        }

        const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;

        if (drillDown.categoryId === 'uncategorized') {
          if (tx.categoryId !== null) return false;
          if (drillDown.flowType === 'income' && tx.amount < 0) return false;
          if (drillDown.flowType === 'expense' && tx.amount >= 0) return false;
          return true;
        }

        if (targetCategoryIds || includeUncategorizedInMulti) {
          const matchesCat = tx.categoryId !== null && (targetCategoryIds?.has(tx.categoryId) ?? false);
          const matchesUncat = includeUncategorizedInMulti && tx.categoryId === null;
          if (!matchesCat && !matchesUncat) return false;

          if (drillDown.flowType && drillDown.flowType !== 'all') {
            if (cat) return cat.type === drillDown.flowType;
            if (drillDown.flowType === 'income') return tx.amount >= 0;
            if (drillDown.flowType === 'expense') return tx.amount < 0;
            return false;
          }
          return true;
        }

        if (drillDown.flowType && drillDown.flowType !== 'all') {
          if (cat) return cat.type === drillDown.flowType;
          if (drillDown.flowType === 'income') return tx.amount >= 0;
          if (drillDown.flowType === 'expense') return tx.amount < 0;
          return false;
        }

        if (drillDown.includeExcluded) {
          return true;
        }

        // 'all' cashflow omits excluded categories
        return !cat || cat.type !== 'excluded';
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [drillDown, ledger.transactions, ledger.categories, transactionsByYear]);

  const navItems: Array<{ id: NavTab; label: string; shortLabel: string; icon: typeof BarChart3 }> = [
    { id: 'report', label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
    { id: 'transactions', label: 'Transactions', shortLabel: 'Transactions', icon: ListFilter },
    { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
  ];

  return (
    <>
      <input
        ref={localFileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleLocalFileInputChange}
      />

      {isCheckingAuth || needsAuth ? (
        <AuthGate
          isCheckingAuth={isCheckingAuth}
          isSigningIn={isLoggingIn}
          isLoadingFile={isFileBusy}
          notice={authNotice}
          onSignIn={handleLogin}
          onLoadFromFile={handleRequestLoadFromFile}
          onGetStarted={() => setNeedsAuth(false)}
        />
      ) : (
        <div className="min-h-screen bg-[#F6F8F9] dark:bg-[#0D1114] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar Navigation (Material Navigation Rail / Drawer) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-56 lg:fixed lg:inset-y-0 bg-white dark:bg-[#13191D] border-r border-slate-200 dark:border-slate-800 px-3 py-3.5 justify-between z-20">
        <div className="space-y-4">
          <div className="px-1.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 dark:bg-blue-500 flex items-center justify-center text-white dark:text-slate-950 font-display font-bold text-sm shrink-0">
              M
            </div>
            <span className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Meridian Cashflow
            </span>
          </div>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors shadow-xs whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Statement
          </button>

          <nav className="space-y-0.5" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[38px] px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.id === 'transactions' && uncategorizedCount > 0 && (
                    <span className="font-mono tabular-nums text-xs text-amber-700 dark:text-amber-400">
                      {uncategorizedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Drive & Theme Controls */}
        <div className="space-y-1.5 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={undoStack.length === 0 || isLoadingDrive || isSavingDrive}
            onClick={handleUndo}
            title={
              undoStack.length > 0
                ? `Undo: ${undoStack[undoStack.length - 1].label} (Ctrl+Z)`
                : 'Nothing to undo'
            }
            className="w-full min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between transition-colors border bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Undo2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {undoStack.length > 0 ? `Undo (${undoStack.length})` : 'Undo'}
              </span>
            </span>
            {undoStack.length > 0 && (
              <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                ⌘Z
              </span>
            )}
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={isFileBusy || isLoadingDrive || isSavingDrive}
              onClick={handleRequestLoadFromFile}
              title="Load ledger JSON from a file"
              className="min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors border bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Load File</span>
            </button>
            <button
              type="button"
              disabled={isFileBusy || isLoadingDrive || isSavingDrive}
              onClick={() => handleSaveToLocalFile(undefined, false)}
              title={localFileName ? `Save to ${localFileName}` : 'Save ledger to a file'}
              className={`min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors border disabled:opacity-40 ${
                !token && hasUnsavedLocalChanges
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300 hover:bg-amber-100/70'
                  : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              <span>Save File</span>
            </button>
          </div>

          {token ? (
            <>
              <button
                type="button"
                disabled={isSavingDrive || isLoadingDrive}
                onClick={() => setConfirmSaveOpen(true)}
                className={`w-full min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between transition-colors border ${
                  hasUnsavedChanges
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300 hover:bg-amber-100/70'
                    : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Save className="w-3.5 h-3.5" />
                  {hasUnsavedChanges ? 'Save to Drive' : 'Synced with Drive'}
                </span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDriveModalOpen(true)}
                  className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 truncate transition-colors"
                >
                  <Cloud className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{user?.email ?? 'Data & Sync'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDark((d) => !d)}
                  aria-label="Toggle dark mode"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-1.5">
              <button
                type="button"
                disabled={isLoggingIn}
                onClick={handleLogin}
                className="w-full min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white transition-colors shadow-xs"
              >
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span>{isLoggingIn ? 'Connecting…' : 'Sign in with Google'}</span>
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDriveModalOpen(true)}
                  className="flex-1 min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 truncate transition-colors"
                >
                  <HardDrive className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {localFileName ?? 'File & Settings'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsDark((d) => !d)}
                  aria-label="Toggle dark mode"
                  className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Viewport Area */}
      <div className="flex-1 lg:pl-56 flex flex-col min-w-0">
        {/* Mobile Compact Top App Bar (48px) */}
        <header className="lg:hidden sticky top-0 z-30 h-12 px-3 bg-white/90 dark:bg-[#13191D]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-blue-600 dark:bg-blue-500 flex items-center justify-center text-white dark:text-slate-950 font-display font-bold text-xs shrink-0">
              M
            </div>
            <span className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
              Meridian Cashflow
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={undoStack.length === 0 || isLoadingDrive || isSavingDrive}
              onClick={handleUndo}
              title={
                undoStack.length > 0
                  ? `Undo: ${undoStack[undoStack.length - 1].label}`
                  : 'Nothing to undo'
              }
              aria-label={
                undoStack.length > 0
                  ? `Undo ${undoStack[undoStack.length - 1].label}`
                  : 'Undo last change'
              }
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              aria-label="Import statement"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
            >
              <Upload className="w-4 h-4" />
            </button>
            {token ? (
              <>
                <button
                  type="button"
                  disabled={isSavingDrive || isLoadingDrive}
                  onClick={() => setConfirmSaveOpen(true)}
                  aria-label="Save to Google Drive"
                  className={`min-h-[36px] px-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1 ${
                    hasUnsavedChanges
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{hasUnsavedChanges ? 'Save' : 'Drive'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDriveModalOpen(true)}
                  aria-label="File and Drive settings"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Cloud className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setDriveModalOpen(true)}
                  aria-label="Local file load and save"
                  className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl ${
                    hasUnsavedLocalChanges
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <HardDrive className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={isLoggingIn}
                  onClick={handleLogin}
                  className="min-h-[36px] px-2.5 rounded-xl text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label="Toggle dark mode"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-4 lg:px-5 py-3.5 pb-20 lg:pb-6 space-y-3.5">
          {driveError && (
            <div
              role="alert"
              className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-red-700 dark:text-red-300"
            >
              <span className="flex-1 min-w-[200px]">{driveError}</span>
              <div className="flex items-center gap-3 shrink-0">
                {token ? (
                  <button
                    type="button"
                    onClick={() => loadFromDrive(token)}
                    className="text-xs font-semibold underline inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setNeedsAuth(true)}
                    className="text-xs font-semibold underline"
                  >
                    OAuth Settings
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDriveError(null)}
                  className="text-xs font-medium opacity-80 hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {isLoadingDrive ? (
            <div className="space-y-4">
              <div className="h-8 w-56 rounded-xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-2xl bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 rounded-2xl bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 animate-pulse" />
            </div>
          ) : (
            <>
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
                  onEditTransaction={(tx) =>
                    setEditorState({ open: true, transaction: tx })
                  }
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
                  onEditTransaction={(tx) =>
                    setEditorState({ open: true, transaction: tx })
                  }
                  onAddTransaction={() =>
                    setEditorState({ open: true, transaction: null })
                  }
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
            </>
          )}
        </main>

        {/* Mobile Bottom Navigation Bar (56px) */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#13191D]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        >
          <div className="grid grid-cols-3 h-14">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    active
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[10px] sm:text-[11px] font-medium tracking-tight truncate max-w-full px-0.5">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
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

      <DriveSyncModal
        open={driveModalOpen}
        isSignedIn={Boolean(token)}
        userEmail={user?.email ?? null}
        userName={user?.displayName ?? null}
        driveFile={driveFile}
        driveVersions={driveVersions}
        hasUnsavedChanges={hasUnsavedChanges}
        isSyncing={isSavingDrive || isLoadingDrive}
        localFileName={localFileName}
        localFileSavedAt={localFileSavedAt}
        hasLocalFileHandle={Boolean(localFileHandle)}
        hasUnsavedLocalChanges={hasUnsavedLocalChanges}
        isFileBusy={isFileBusy}
        ledger={ledger}
        onClose={() => setDriveModalOpen(false)}
        onLoadFromFile={handleRequestLoadFromFile}
        onSaveToFile={handleSaveToLocalFile}
        onSignIn={handleLogin}
        onRequestSaveToDrive={() => {
          setDriveModalOpen(false);
          setConfirmSaveOpen(true);
        }}
        onReloadFromDrive={() => {
          if (token) {
            setDriveModalOpen(false);
            loadFromDrive(token);
          }
        }}
        onRestoreVersion={handleRestoreDriveVersion}
        onChangeCurrency={(currency) => {
          updateLedger((prev) => ({ ...prev, currency }), `Change currency to ${currency}`);
          showToast(`Currency changed to ${currency}`, true);
        }}
        onSignOut={handleSignOut}
      />

      {/* Mandatory Confirmation Dialog for Google Drive File Creation / Overwrite */}
      <ConfirmDialog
        open={confirmSaveOpen}
        title={
          driveFile
            ? `Save new version of '${driveFile.name}' to Google Drive?`
            : `Create '${DEFAULT_LEDGER_FILENAME}' in Google Drive?`
        }
        description={
          driveFile
            ? `Your previous Drive file will be backed up first before updating '${driveFile.name}', keeping the last ${MAX_LEDGER_VERSIONS} saved versions.`
            : 'This will create a new JSON file in your Google Drive to store your ledger and retain up to 3 saved versions.'
        }
        details={[
          `${ledger.transactions.length.toLocaleString()} transaction(s)`,
          `${ledger.categories.length} category entries`,
          `${ledger.rules.length} keyword rule(s)`,
        ]}
        confirmLabel="Save to Google Drive"
        isBusy={isSavingDrive}
        progress={saveDriveProgress}
        onConfirm={executeSaveToDrive}
        onCancel={() => setConfirmSaveOpen(false)}
      />

      {/* Confirmation Dialog for Bulk Transaction Delete */}
      <ConfirmDialog
        open={pendingBulkDeleteIds !== null}
        title={`Delete ${pendingBulkDeleteIds?.length ?? 0} transaction(s)?`}
        description="These transactions will be removed from your in-memory ledger. You can still avoid overwriting Google Drive until you save."
        confirmLabel="Delete Transactions"
        destructive
        onConfirm={handleConfirmBulkDelete}
        onCancel={() => setPendingBulkDeleteIds(null)}
      />

      {/* Confirmation Dialog for Applying Categories & Rules */}
      <ConfirmDialog
        open={pendingConfigUpdate !== null}
        title={`Replace categories & rules from ${pendingConfigUpdate?.sourceLabel ?? 'file'}?`}
        description="This updates your in-memory categories and auto-categorization rules while keeping your transactions intact. Matching category names will stay linked, and you can review before saving to Google Drive."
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
    </div>
      )}
    </>
  );
}
