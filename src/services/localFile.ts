import { AccountType, LedgerDocument } from '../types/finance';
import { createEmptyLedger, isAccountType } from '../utils/defaults';

export const DEFAULT_LEDGER_FILENAME = 'cashflow-ledger.json';
const COMPACT_THRESHOLD_BYTES = 2 * 1024 * 1024;

export function normalizeLedgerDocument(raw: unknown): LedgerDocument {
  const fallback = createEmptyLedger();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }
  const obj = raw as Partial<LedgerDocument>;
  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    currency: typeof obj.currency === 'string' && obj.currency ? obj.currency : 'CAD',
    categories:
      Array.isArray(obj.categories) && obj.categories.length > 0
        ? obj.categories
        : fallback.categories,
    rules: Array.isArray(obj.rules) ? obj.rules : fallback.rules,
    transactions: Array.isArray(obj.transactions) ? obj.transactions : [],
    closedAccounts: Array.isArray(obj.closedAccounts) ? obj.closedAccounts : [],
    accountTypes: (() => {
      const normalized: Record<string, AccountType> = {};
      if (
        obj.accountTypes &&
        typeof obj.accountTypes === 'object' &&
        !Array.isArray(obj.accountTypes)
      ) {
        for (const [acct, rawType] of Object.entries(obj.accountTypes)) {
          if (acct && isAccountType(rawType)) {
            normalized[acct] = rawType;
          }
        }
      }
      return normalized;
    })(),
  };
}

export interface LocalFileHandle {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string | Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

interface PickerWindow extends Window {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    excludeAcceptAllOption?: boolean;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<LocalFileHandle[]>;
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    excludeAcceptAllOption?: boolean;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<LocalFileHandle>;
}

export interface LoadedLocalFileResult {
  ledger: LedgerDocument;
  fileName: string;
  fileHandle: LocalFileHandle | null;
}

export interface SavedLocalFileResult {
  fileName: string;
  fileHandle: LocalFileHandle | null;
  method: 'handle' | 'download';
  savedAt: string;
}

function isTopLevelWindow(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self === window.top;
  } catch {
    return false;
  }
}

export function canUseNativeOpenPicker(): boolean {
  if (!isTopLevelWindow()) return false;
  return typeof (window as PickerWindow).showOpenFilePicker === 'function';
}

export function canUseNativeSavePicker(): boolean {
  if (!isTopLevelWindow()) return false;
  return typeof (window as PickerWindow).showSaveFilePicker === 'function';
}

export function serializeLedgerForFile(ledger: LedgerDocument): string {
  const payload: LedgerDocument = {
    ...ledger,
    updatedAt: new Date().toISOString(),
  };
  const pretty = JSON.stringify(payload, null, 2);
  if (pretty.length <= COMPACT_THRESHOLD_BYTES) {
    return pretty;
  }
  return JSON.stringify(payload);
}

export async function parseLedgerFromFile(file: File): Promise<LedgerDocument> {
  const text = await file.text();
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(`"${file.name}" is not valid JSON.`);
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`"${file.name}" does not contain a valid ledger object.`);
  }

  const obj = raw as Record<string, unknown>;
  const hasLedgerFields =
    Array.isArray(obj.transactions) ||
    Array.isArray(obj.categories) ||
    Array.isArray(obj.rules);

  if (!hasLedgerFields) {
    throw new Error(
      `"${file.name}" does not appear to be a Clear Cashflow ledger file.`
    );
  }

  return normalizeLedgerDocument(raw);
}

export async function openLedgerWithNativePicker(): Promise<LoadedLocalFileResult | null> {
  const pickerWin = window as PickerWindow;
  if (!pickerWin.showOpenFilePicker) {
    throw new Error('Native file picker is not supported in this browser.');
  }

  const handles = await pickerWin.showOpenFilePicker({
    multiple: false,
    excludeAcceptAllOption: false,
    types: [
      {
        description: 'Clear Cashflow Ledger (.json)',
        accept: {
          'application/json': ['.json'],
        },
      },
    ],
  });

  const handle = handles[0];
  if (!handle) return null;

  const file = await handle.getFile();
  const ledger = await parseLedgerFromFile(file);

  return {
    ledger,
    fileName: handle.name || file.name,
    fileHandle: handle,
  };
}

async function ensureWritePermission(handle: LocalFileHandle): Promise<boolean> {
  try {
    if (handle.queryPermission) {
      const current = await handle.queryPermission({ mode: 'readwrite' });
      if (current === 'granted') return true;
    }
    if (handle.requestPermission) {
      const requested = await handle.requestPermission({ mode: 'readwrite' });
      return requested === 'granted';
    }
    return true;
  } catch {
    return false;
  }
}

export function triggerDownloadLedgerFile(
  content: string,
  fileName: string
): SavedLocalFileResult {
  const safeName = fileName.trim()
    ? fileName.trim().endsWith('.json')
      ? fileName.trim()
      : `${fileName.trim()}.json`
    : DEFAULT_LEDGER_FILENAME;

  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    fileName: safeName,
    fileHandle: null,
    method: 'download',
    savedAt: new Date().toISOString(),
  };
}

export async function saveLedgerToLocalFile(
  ledger: LedgerDocument,
  options: {
    fileHandle?: LocalFileHandle | null;
    suggestedName?: string;
    forceSaveAs?: boolean;
  } = {}
): Promise<SavedLocalFileResult | null> {
  const suggestedName = options.suggestedName?.trim() || DEFAULT_LEDGER_FILENAME;
  const content = serializeLedgerForFile(ledger);

  // 1. Write directly to an existing FileSystemFileHandle if available and not Save As
  if (options.fileHandle && !options.forceSaveAs) {
    const allowed = await ensureWritePermission(options.fileHandle);
    if (allowed) {
      const writable = await options.fileHandle.createWritable();
      await writable.write(content);
      await writable.close();
      return {
        fileName: options.fileHandle.name,
        fileHandle: options.fileHandle,
        method: 'handle',
        savedAt: new Date().toISOString(),
      };
    }
  }

  // 2. Open native OS "Save As" dialog when running in a top-level supported browser
  if (canUseNativeSavePicker()) {
    const pickerWin = window as PickerWindow;
    try {
      const handle = await pickerWin.showSaveFilePicker!({
        suggestedName,
        excludeAcceptAllOption: false,
        types: [
          {
            description: 'Clear Cashflow Ledger (.json)',
            accept: {
              'application/json': ['.json'],
            },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return {
        fileName: handle.name || suggestedName,
        fileHandle: handle,
        method: 'handle',
        savedAt: new Date().toISOString(),
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return null;
      }
      // Fall back to standard download if picker is blocked (e.g., iframe security policy)
    }
  }

  // 3. Fallback: browser download / file save dialog
  return triggerDownloadLedgerFile(content, suggestedName);
}
