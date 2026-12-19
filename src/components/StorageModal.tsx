import { useMemo, useState } from 'react';
import {
  Check,
  Database,
  Download,
  FileCode2,
  FolderOpen,
  HardDrive,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { LedgerDocument } from '../types/finance';
import { formatApproximateBytes } from '../services/browserStorage';
import {
  canUseNativeSavePicker,
  DEFAULT_LEDGER_FILENAME,
  ensureCcfFileName,
  LEDGER_FILE_DESCRIPTION,
  LEDGER_FILE_EXTENSION,
} from '../services/localFile';

interface StorageModalProps {
  open: boolean;
  browserSavedAt: string | null;
  localFileName: string | null;
  localFileSavedAt: string | null;
  hasLocalFileHandle: boolean;
  hasUnsavedFileChanges: boolean;
  isFileBusy: boolean;
  ledger: LedgerDocument;
  onClose: () => void;
  onLoadFromFile: () => void;
  onSaveToFile: (customFileName?: string, forceSaveAs?: boolean) => void;
  onRequestClearBrowserStorage: () => void;
  onChangeCurrency: (currency: string) => void;
}

export function StorageModal({
  open,
  browserSavedAt,
  localFileName,
  localFileSavedAt,
  hasLocalFileHandle,
  hasUnsavedFileChanges,
  isFileBusy,
  ledger,
  onClose,
  onLoadFromFile,
  onSaveToFile,
  onRequestClearBrowserStorage,
  onChangeCurrency,
}: StorageModalProps) {
  const [showRawJson, setShowRawJson] = useState(false);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [customSaveName, setCustomSaveName] = useState('');

  const approxStorageSize = useMemo(() => {
    if (!open) return '';
    try {
      const bytes = new Blob([JSON.stringify(ledger)]).size;
      return formatApproximateBytes(bytes);
    } catch {
      return '';
    }
  }, [open, ledger]);

  const previewJson = useMemo(() => {
    if (!open || !showRawJson) return '';
    // Keep preview snappy for 14k+ transaction ledgers
    if (ledger.transactions.length > 500) {
      return JSON.stringify(
        {
          ...ledger,
          transactions: [
            ...ledger.transactions.slice(0, 50),
            `... (${(ledger.transactions.length - 50).toLocaleString()} more transactions omitted in preview)`,
          ],
        },
        null,
        2
      );
    }
    return JSON.stringify(ledger, null, 2);
  }, [open, showRawJson, ledger]);

  if (!open) return null;

  const nativeSaveSupported = canUseNativeSavePicker();
  const activeSuggestedName = ensureCcfFileName(localFileName);

  const handleSaveAsClick = () => {
    if (nativeSaveSupported) {
      onSaveToFile(activeSuggestedName, true);
      return;
    }
    setCustomSaveName(activeSuggestedName);
    setSaveAsOpen((prev) => !prev);
  };

  const handleConfirmSaveAs = (e: React.FormEvent) => {
    e.preventDefault();
    const targetName = ensureCcfFileName(customSaveName.trim() || activeSuggestedName);
    setSaveAsOpen(false);
    onSaveToFile(targetName, true);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="storage-modal-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2
              id="storage-modal-title"
              className="font-display font-semibold text-base text-slate-900 dark:text-slate-100"
            >
              Data &amp; Local Storage
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Saved automatically in your browser · Export or restore via {LEDGER_FILE_DESCRIPTION} ({LEDGER_FILE_EXTENSION}) anytime
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close storage settings"
            className="min-w-[38px] min-h-[38px] -mr-1 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 thin-scrollbar">
          {/* Browser Storage Card */}
          <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Database className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Browser Storage (Auto-Saved)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {browserSavedAt
                      ? `Last saved to browser: ${new Date(browserSavedAt).toLocaleString()}`
                      : 'Changes are automatically kept across page refreshes and browser restarts'}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                    {ledger.transactions.length.toLocaleString()} tx · {ledger.categories.length}{' '}
                    categories · {ledger.rules.length} rules
                    {approxStorageSize ? ` · ${approxStorageSize}` : ''}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                No need to re-select your file on refresh.
              </span>
              <button
                type="button"
                disabled={isFileBusy}
                onClick={onRequestClearBrowserStorage}
                className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/70 border border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-400 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Browser Storage
              </button>
            </div>
          </div>

          {/* Local File Storage Card */}
          <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <HardDrive className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {localFileName
                      ? `${LEDGER_FILE_DESCRIPTION}: ${localFileName}`
                      : `${LEDGER_FILE_DESCRIPTION} (${LEDGER_FILE_EXTENSION})`}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {localFileSavedAt
                      ? `Last exported to file: ${new Date(localFileSavedAt).toLocaleString()}${
                          hasLocalFileHandle ? ' · Linked file handle' : ''
                        }`
                      : localFileName
                      ? hasLocalFileHandle
                        ? 'Opened via file selector · Saving updates this file directly'
                        : `Loaded from ${LEDGER_FILE_DESCRIPTION}`
                      : `Open or export your entire ledger (transactions, categories, rules & account types) as a ${LEDGER_FILE_DESCRIPTION} (${LEDGER_FILE_EXTENSION})`}
                  </p>
                </div>
              </div>
              {hasUnsavedFileChanges && (
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap shrink-0">
                  Not yet exported
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={isFileBusy}
                onClick={onLoadFromFile}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Load from File…
              </button>

              <button
                type="button"
                disabled={isFileBusy}
                onClick={() => onSaveToFile(activeSuggestedName, false)}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-200 text-white dark:text-slate-950 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {hasLocalFileHandle ? 'Save to File' : 'Save to File…'}
              </button>

              <button
                type="button"
                disabled={isFileBusy}
                onClick={handleSaveAsClick}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Save As…
              </button>
            </div>

            {saveAsOpen && !nativeSaveSupported && (
              <form
                onSubmit={handleConfirmSaveAs}
                className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={customSaveName}
                  onChange={(e) => setCustomSaveName(e.target.value)}
                  placeholder={DEFAULT_LEDGER_FILENAME}
                  aria-label="Save CCF Data File name"
                  className="flex-1 min-w-[180px] min-h-[36px] bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
                <button
                  type="submit"
                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save {LEDGER_FILE_DESCRIPTION}
                </button>
                <button
                  type="button"
                  onClick={() => setSaveAsOpen(false)}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>

          {/* Currency Setting */}
          <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Display Currency
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Used to format amounts across reports and transactions
              </p>
            </div>
            <select
              aria-label="Select display currency"
              value={ledger.currency}
              onChange={(e) => onChangeCurrency(e.target.value)}
              className="min-h-[40px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              <option value="CAD">CAD ($)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>

          {/* Inspect Human-Readable JSON */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowRawJson((v) => !v)}
              className="inline-flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              <FileCode2 className="w-4 h-4" />
              {showRawJson
                ? `Hide ${LEDGER_FILE_DESCRIPTION} preview`
                : `Preview readable ${LEDGER_FILE_DESCRIPTION} (${LEDGER_FILE_EXTENSION})`}
            </button>

            {showRawJson && (
              <pre className="max-h-56 overflow-auto bg-slate-950 text-slate-200 p-4 rounded-xl text-[11px] font-mono leading-relaxed thin-scrollbar">
                {previewJson}
              </pre>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between gap-3 shrink-0 pb-safe">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {ledger.transactions.length.toLocaleString()} transactions saved in browser
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
