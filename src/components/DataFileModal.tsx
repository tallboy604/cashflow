import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Download,
  FileCode2,
  FolderOpen,
  HardDrive,
  Save,
  X,
} from 'lucide-react';
import { LedgerDocument } from '../types/finance';
import {
  canUseNativeSavePicker,
  DEFAULT_LEDGER_FILENAME,
  ensureCcfFileName,
  LEDGER_FILE_DESCRIPTION,
  LEDGER_FILE_EXTENSION,
} from '../services/localFile';

export interface DataFileModalProps {
  open: boolean;
  localFileName: string | null;
  localFileSavedAt: string | null;
  hasLocalFileHandle: boolean;
  hasUnsavedFileChanges: boolean;
  isFileBusy: boolean;
  ledger: LedgerDocument;
  onClose: () => void;
  onLoadFromFile: () => void;
  onSaveToFile: (customFileName?: string, forceSaveAs?: boolean) => void;
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Not available';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Not available';
  return parsed.toLocaleString();
}

export function DataFileModal({
  open,
  localFileName,
  localFileSavedAt,
  hasLocalFileHandle,
  hasUnsavedFileChanges,
  isFileBusy,
  ledger,
  onClose,
  onLoadFromFile,
  onSaveToFile,
}: DataFileModalProps) {
  const [showRawJson, setShowRawJson] = useState(false);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [customSaveName, setCustomSaveName] = useState('');

  useEffect(() => {
    if (!open) {
      setSaveAsOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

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
  const lastModifiedLabel = formatTimestamp(ledger.updatedAt);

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
      aria-labelledby="data-file-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2
              id="data-file-modal-title"
              className="font-display font-semibold text-base text-slate-900 dark:text-slate-100"
            >
              {LEDGER_FILE_DESCRIPTION}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Open or save your portable {LEDGER_FILE_EXTENSION} backup anytime
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close data file dialog"
            className="min-w-[36px] min-h-[36px] -mr-1 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 thin-scrollbar">
          <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <HardDrive className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {localFileName ?? `${LEDGER_FILE_DESCRIPTION} (${LEDGER_FILE_EXTENSION})`}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {localFileName
                      ? hasLocalFileHandle
                        ? 'Linked file handle · Saving updates this file directly'
                        : `Loaded from ${LEDGER_FILE_DESCRIPTION}`
                      : 'Transactions, categories, automation rules, account types & appearance'}
                  </p>
                </div>
              </div>
              {hasUnsavedFileChanges && (
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap shrink-0">
                  Unsaved changes
                </span>
              )}
            </div>

            {/* Timestamps */}
            <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Last modified
                  </p>
                  <p className="font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {lastModifiedLabel}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Save className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Last saved to file
                  </p>
                  <p className="font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {localFileSavedAt ? formatTimestamp(localFileSavedAt) : 'Not saved yet'}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isFileBusy}
                onClick={onLoadFromFile}
                className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Open Data File…
              </button>

              <button
                type="button"
                disabled={isFileBusy}
                onClick={() => onSaveToFile(activeSuggestedName, false)}
                className="min-h-[38px] px-4 py-2 rounded-xl text-xs font-medium bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-200 text-white dark:text-slate-950 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {hasLocalFileHandle ? 'Save Data File' : 'Save Data File…'}
              </button>

              <button
                type="button"
                disabled={isFileBusy}
                onClick={handleSaveAsClick}
                className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Save As…
              </button>
            </div>

            {saveAsOpen && !nativeSaveSupported && (
              <form
                onSubmit={handleConfirmSaveAs}
                className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-2"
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
                  Save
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
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between gap-3 shrink-0 pb-safe">
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {ledger.transactions.length.toLocaleString()} tx · {ledger.categories.length} categories ·{' '}
            {ledger.rules.length} rules
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
