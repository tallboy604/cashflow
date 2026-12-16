import { useMemo, useState } from 'react';
import {
  Cloud,
  Download,
  FileCode2,
  History,
  LogOut,
  RefreshCw,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';
import { DriveFileMeta, LedgerDocument } from '../types/finance';
import { isBackupLedgerFilename } from '../services/drive';

interface DriveSyncModalProps {
  open: boolean;
  userEmail: string | null;
  userName: string | null;
  driveFile: DriveFileMeta | null;
  driveVersions: DriveFileMeta[];
  hasUnsavedChanges: boolean;
  isSyncing: boolean;
  ledger: LedgerDocument;
  onClose: () => void;
  onRequestSaveToDrive: () => void;
  onReloadFromDrive: () => void;
  onRestoreVersion: (file: DriveFileMeta) => void;
  onChangeCurrency: (currency: string) => void;
  onSignOut: () => void;
}

function formatFileSize(sizeStr?: string): string | null {
  if (!sizeStr) return null;
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DriveSyncModal({
  open,
  userEmail,
  userName,
  driveFile,
  driveVersions,
  hasUnsavedChanges,
  isSyncing,
  ledger,
  onClose,
  onRequestSaveToDrive,
  onReloadFromDrive,
  onRestoreVersion,
  onChangeCurrency,
  onSignOut,
}: DriveSyncModalProps) {
  const [showRawJson, setShowRawJson] = useState(false);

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

  const handleDownloadBackup = () => {
    const json = JSON.stringify(ledger, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = driveFile?.name || 'cashflow-ledger.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-sync-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2
              id="drive-sync-title"
              className="font-display font-semibold text-base text-slate-900 dark:text-slate-100"
            >
              Google Drive &amp; Session Settings
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {userName ? `${userName} · ` : ''}
              {userEmail ?? 'Signed in'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-w-[38px] min-h-[38px] -mr-1 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 thin-scrollbar">
          {/* Drive File Status */}
          <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                  <Cloud className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {driveFile ? driveFile.name : 'cashflow-ledger.json (Not yet saved to Drive)'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {driveFile?.modifiedTime
                      ? `Last saved: ${new Date(driveFile.modifiedTime).toLocaleString()} · Keeps last 3 versions`
                      : 'Lives in browser memory until you save to your Google Drive (keeps last 3 versions)'}
                  </p>
                </div>
              </div>
              {hasUnsavedChanges && (
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
                  Unsaved changes
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={isSyncing}
                onClick={onRequestSaveToDrive}
                className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-medium bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                {driveFile ? 'Save Changes to Google Drive' : 'Create File in Google Drive'}
              </button>

              {driveFile && (
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={onReloadFromDrive}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reload from Drive
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadBackup}
                className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download JSON
              </button>
            </div>
          </div>

          {/* Saved Version History (Last 3) */}
          {driveVersions.length > 0 && (
            <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <History className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Saved Drive Versions ({driveVersions.length} of 3 kept)</span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Previous versions rotate automatically on each save
                </span>
              </div>

              <div className="divide-y divide-slate-200/70 dark:divide-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#161D22] overflow-hidden">
                {driveVersions.map((ver, idx) => {
                  const isCurrent = ver.id === driveFile?.id || (!isBackupLedgerFilename(ver.name) && idx === 0);
                  const sizeLabel = formatFileSize(ver.size);
                  return (
                    <div
                      key={ver.id}
                      className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {isCurrent ? 'Latest (Current)' : `Backup #${idx}`}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400 truncate">
                            {ver.name}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {ver.modifiedTime
                            ? new Date(ver.modifiedTime).toLocaleString()
                            : 'Timestamp unavailable'}
                          {sizeLabel ? ` · ${sizeLabel}` : ''}
                        </p>
                      </div>

                      {!isCurrent && (
                        <button
                          type="button"
                          disabled={isSyncing}
                          onClick={() => onRestoreVersion(ver)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/60 dark:hover:text-blue-300 inline-flex items-center gap-1 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Load Version
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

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
              className="inline-flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              <FileCode2 className="w-4 h-4" />
              {showRawJson ? 'Hide readable JSON preview' : 'Preview human-readable JSON file'}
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
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out &amp; clear memory
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
