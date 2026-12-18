import { AccountType, DriveFileMeta, LedgerDocument } from '../types/finance';
import { createEmptyLedger, isAccountType } from '../utils/defaults';

export const DEFAULT_LEDGER_FILENAME = 'cashflow-ledger.json';
export const BACKUP_LEDGER_PREFIX = 'cashflow-ledger-backup-';
export const MAX_LEDGER_VERSIONS = 3;

export interface DriveSaveProgress {
  phase: string;
  percent: number;
}

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const MULTIPART_THRESHOLD_BYTES = 4 * 1024 * 1024; // Use resumable upload above 4 MB (Drive multipart limit is 5 MB)

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export function isBackupLedgerFilename(name: string): boolean {
  return name.startsWith(BACKUP_LEDGER_PREFIX) && name.endsWith('.json');
}

function formatBackupTimestamp(isoOrDate?: string): string {
  const d = isoOrDate ? new Date(isoOrDate) : new Date();
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  return safeDate
    .toISOString()
    .replace(/[:.]/g, '-')
    .replace('T', '_')
    .slice(0, 19);
}

async function handleDriveResponse(res: Response): Promise<Response> {
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    let detail = `Google Drive request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        detail = errBody.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res;
}

export async function listLedgerFiles(accessToken: string): Promise<DriveFileMeta[]> {
  const query = encodeURIComponent(
    "mimeType = 'application/json' and trashed = false"
  );
  const fields = encodeURIComponent('files(id, name, modifiedTime, size)');
  const url = `${DRIVE_FILES_API}?q=${query}&fields=${fields}&orderBy=modifiedTime desc&pageSize=25`;

  const res = await handleDriveResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

export function getLedgerVersions(
  files: DriveFileMeta[],
  primaryFile?: DriveFileMeta | null
): DriveFileMeta[] {
  const primary =
    primaryFile ??
    files.find((f) => f.name === DEFAULT_LEDGER_FILENAME) ??
    files.find((f) => !isBackupLedgerFilename(f.name)) ??
    null;

  const backups = files
    .filter((f) => isBackupLedgerFilename(f.name) && f.id !== primary?.id)
    .sort((a, b) =>
      (b.modifiedTime ?? '').localeCompare(a.modifiedTime ?? '')
    );

  const result: DriveFileMeta[] = [];
  if (primary) result.push(primary);
  for (const b of backups) {
    if (result.length >= MAX_LEDGER_VERSIONS) break;
    result.push(b);
  }
  return result;
}

export async function loadLedgerFile(
  accessToken: string,
  fileId: string
): Promise<LedgerDocument> {
  const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`;
  const res = await handleDriveResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
  const raw = await res.json();
  return normalizeLedgerDocument(raw);
}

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
    categories: Array.isArray(obj.categories) && obj.categories.length > 0
      ? obj.categories
      : fallback.categories,
    rules: Array.isArray(obj.rules) ? obj.rules : fallback.rules,
    transactions: Array.isArray(obj.transactions) ? obj.transactions : [],
    closedAccounts: Array.isArray(obj.closedAccounts) ? obj.closedAccounts : [],
    accountTypes: (() => {
      const normalized: Record<string, AccountType> = {};
      if (obj.accountTypes && typeof obj.accountTypes === 'object' && !Array.isArray(obj.accountTypes)) {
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

function buildMultipartBody(
  metadata: Record<string, unknown>,
  content: string,
  boundary: string
): string {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    content,
    `--${boundary}--`,
  ].join('\r\n');
}

function serializeLedger(ledger: LedgerDocument): string {
  const payload: LedgerDocument = {
    ...ledger,
    updatedAt: new Date().toISOString(),
  };
  const pretty = JSON.stringify(payload, null, 2);
  if (pretty.length <= MULTIPART_THRESHOLD_BYTES) {
    return pretty;
  }
  // Keep file size compact for very large ledgers (e.g., 14k+ transactions)
  return JSON.stringify(payload);
}

function sendXhrUpload(
  method: 'POST' | 'PATCH' | 'PUT',
  url: string,
  headers: Record<string, string>,
  body: string,
  onUploadFraction?: (fraction: number) => void
): Promise<DriveFileMeta> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0 && onUploadFraction) {
        onUploadFraction(Math.min(1, Math.max(0, e.loaded / e.total)));
      }
    };

    xhr.onload = () => {
      if (xhr.status === 401) {
        reject(new DriveAuthError());
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        let detail = `Google Drive request failed (${xhr.status})`;
        try {
          const errBody = JSON.parse(xhr.responseText);
          if (errBody?.error?.message) {
            detail = errBody.error.message;
          }
        } catch {
          // ignore parse error
        }
        reject(new Error(detail));
        return;
      }
      try {
        resolve(JSON.parse(xhr.responseText) as DriveFileMeta);
      } catch {
        reject(new Error('Invalid response from Google Drive.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading to Google Drive.'));
    };

    xhr.send(body);
  });
}

async function uploadResumable(
  accessToken: string,
  method: 'POST' | 'PATCH',
  endpoint: string,
  metadata: Record<string, unknown>,
  content: string,
  onUploadFraction?: (fraction: number) => void
): Promise<DriveFileMeta> {
  const initRes = await handleDriveResponse(
    await fetch(`${endpoint}?uploadType=resumable&fields=id,name,modifiedTime,size`, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'application/json',
      },
      body: JSON.stringify(metadata),
    })
  );

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive did not return a resumable upload URL.');
  }

  return sendXhrUpload(
    'PUT',
    uploadUrl,
    {
      'Content-Type': 'application/json; charset=UTF-8',
    },
    content,
    onUploadFraction
  );
}

export async function createLedgerFile(
  accessToken: string,
  ledger: LedgerDocument,
  filename = DEFAULT_LEDGER_FILENAME,
  onUploadFraction?: (fraction: number) => void
): Promise<DriveFileMeta> {
  const serialized = serializeLedger(ledger);
  const metadata = { name: filename, mimeType: 'application/json' };

  if (serialized.length > MULTIPART_THRESHOLD_BYTES) {
    return uploadResumable(accessToken, 'POST', DRIVE_UPLOAD_API, metadata, serialized, onUploadFraction);
  }

  const boundary = `meridian_${Date.now().toString(36)}`;
  const body = buildMultipartBody(metadata, serialized, boundary);

  return sendXhrUpload(
    'POST',
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,modifiedTime,size`,
    {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
    onUploadFraction
  );
}

export async function updateLedgerFile(
  accessToken: string,
  fileId: string,
  ledger: LedgerDocument,
  onUploadFraction?: (fraction: number) => void
): Promise<DriveFileMeta> {
  const serialized = serializeLedger(ledger);
  const metadata = { mimeType: 'application/json' };
  const endpoint = `${DRIVE_UPLOAD_API}/${encodeURIComponent(fileId)}`;

  if (serialized.length > MULTIPART_THRESHOLD_BYTES) {
    return uploadResumable(accessToken, 'PATCH', endpoint, metadata, serialized, onUploadFraction);
  }

  const boundary = `meridian_${Date.now().toString(36)}`;
  const body = buildMultipartBody(metadata, serialized, boundary);

  return sendXhrUpload(
    'PATCH',
    `${endpoint}?uploadType=multipart&fields=id,name,modifiedTime,size`,
    {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
    onUploadFraction
  );
}

export async function copyLedgerFile(
  accessToken: string,
  sourceFileId: string,
  backupName: string
): Promise<DriveFileMeta> {
  const res = await handleDriveResponse(
    await fetch(
      `${DRIVE_FILES_API}/${encodeURIComponent(sourceFileId)}/copy?fields=id,name,modifiedTime,size`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({ name: backupName }),
      }
    )
  );
  return await res.json();
}

export async function trashDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  await handleDriveResponse(
    await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({ trashed: true }),
    })
  );
}

/**
 * Saves the current ledger to Google Drive while preserving the last 3 versions:
 * 1. If a primary file already exists, snapshots it server-side as a timestamped backup.
 * 2. Updates the primary file with the latest ledger data (or creates it if missing).
 * 3. Prunes older backup snapshots so at most `maxVersions` (default 3) total versions remain.
 */
export async function saveLedgerWithHistory(
  accessToken: string,
  existingFile: DriveFileMeta | null,
  ledger: LedgerDocument,
  maxVersions = MAX_LEDGER_VERSIONS,
  onProgress?: (progress: DriveSaveProgress) => void
): Promise<{ primary: DriveFileMeta; versions: DriveFileMeta[] }> {
  let primary: DriveFileMeta;
  let newBackup: DriveFileMeta | null = null;

  onProgress?.({ phase: 'Preparing ledger snapshot…', percent: 10 });

  const reportUpload = (fraction: number) => {
    const startPct = existingFile ? 35 : 15;
    const endPct = 85;
    const pct = Math.round(startPct + fraction * (endPct - startPct));
    onProgress?.({
      phase: `Uploading ledger to Google Drive (${Math.round(fraction * 100)}%)…`,
      percent: pct,
    });
  };

  if (existingFile) {
    onProgress?.({ phase: 'Creating backup of previous Drive version…', percent: 20 });
    const backupName = `${BACKUP_LEDGER_PREFIX}${formatBackupTimestamp(existingFile.modifiedTime)}.json`;
    let fileMissingInDrive = false;

    try {
      newBackup = await copyLedgerFile(accessToken, existingFile.id, backupName);
    } catch (err) {
      if (err instanceof DriveAuthError) throw err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('not found') || msg.includes('404')) {
        fileMissingInDrive = true;
      } else {
        console.warn('Could not snapshot previous Drive version before overwrite:', err);
      }
    }

    onProgress?.({ phase: 'Uploading updated ledger…', percent: 35 });

    if (fileMissingInDrive) {
      primary = await createLedgerFile(accessToken, ledger, DEFAULT_LEDGER_FILENAME, reportUpload);
    } else {
      primary = await updateLedgerFile(accessToken, existingFile.id, ledger, reportUpload);
    }
  } else {
    onProgress?.({ phase: 'Creating ledger file in Google Drive…', percent: 15 });
    primary = await createLedgerFile(accessToken, ledger, DEFAULT_LEDGER_FILENAME, reportUpload);
  }

  onProgress?.({ phase: 'Updating saved version history…', percent: 90 });

  // List files to prune backups beyond the newest (maxVersions - 1)
  let versions: DriveFileMeta[] = newBackup ? [primary, newBackup] : [primary];
  try {
    const allFiles = await listLedgerFiles(accessToken);
    const backups = allFiles
      .filter((f) => isBackupLedgerFilename(f.name) && f.id !== primary.id)
      .sort((a, b) => (b.modifiedTime ?? '').localeCompare(a.modifiedTime ?? ''));

    const maxBackups = Math.max(0, maxVersions - 1);
    const keptBackups = backups.slice(0, maxBackups);
    const obsoleteBackups = backups.slice(maxBackups);

    if (obsoleteBackups.length > 0) {
      await Promise.all(
        obsoleteBackups.map((oldFile) =>
          trashDriveFile(accessToken, oldFile.id).catch((err) => {
            if (err instanceof DriveAuthError) throw err;
            console.warn('Failed to prune old backup version:', oldFile.name, err);
          })
        )
      );
    }

    versions = [primary, ...keptBackups];
  } catch (err) {
    if (err instanceof DriveAuthError) throw err;
    console.warn('Failed to refresh or prune Drive version history:', err);
  }

  onProgress?.({ phase: 'Save complete', percent: 100 });

  return { primary, versions };
}
