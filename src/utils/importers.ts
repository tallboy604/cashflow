import { CategorizationRule, Category, ParsedImportRow, Transaction } from '../types/finance';
import {
  matchTransactionAgainstPreparedRules,
  prepareRules,
} from './categorizer';
import { generateId } from './defaults';

export interface ImportProgress {
  phase: string;
  processed: number;
  total: number;
  percent: number;
}

export type ImportProgressCallback = (progress: ImportProgress) => void;

export const yieldToMain = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 0));

const SLICE_BUDGET_MS = 14;

export interface CsvParseResult {
  format: 'wealthsimple' | 'generic';
  headers: string[];
  rawRows: string[][];
  detectedMapping: CsvColumnMapping;
}

export interface CsvColumnMapping {
  dateCol: number;
  descriptionCol: number;
  amountCol: number; // -1 if using debit/credit split
  debitCol: number;  // -1 if using signed amountCol
  creditCol: number; // -1 if using signed amountCol
  typeCol: number;   // optional (e.g. WealthSimple 'transaction' column)
  invertSign: boolean;
}

/**
 * RFC-4180 compliant CSV parser handling quoted commas, quotes, and CRLF/LF
 */
export function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const normalized = text.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM

  for (let i = 0; i < normalized.length; i += 1) {
    const char = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (char === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell !== '')) {
    rows.push(currentRow);
  }

  return rows;
}

/**
 * Chunked non-blocking CSV matrix parser for large files
 */
export async function parseCsvMatrixAsync(
  text: string,
  onProgress?: ImportProgressCallback,
  signal?: AbortSignal
): Promise<string[][]> {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const normalized = text.replace(/^\uFEFF/, '');
  const len = normalized.length;
  let sliceStart = performance.now();

  onProgress?.({
    phase: 'Reading CSV structure…',
    processed: 0,
    total: len,
    percent: 0,
  });

  for (let i = 0; i < len; i += 1) {
    if ((i & 8191) === 8191) {
      if (signal?.aborted) throw new DOMException('Import cancelled', 'AbortError');
      if (performance.now() - sliceStart >= SLICE_BUDGET_MS) {
        onProgress?.({
          phase: 'Reading CSV structure…',
          processed: i,
          total: len,
          percent: Math.min(45, Math.round((i / len) * 45)),
        });
        await yieldToMain();
        if (signal?.aborted) throw new DOMException('Import cancelled', 'AbortError');
        sliceStart = performance.now();
      }
    }

    const char = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (char === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell !== '')) {
    rows.push(currentRow);
  }

  return rows;
}

function analyzeCsvMatrix(matrix: string[][]): CsvParseResult {
  if (matrix.length < 2) {
    throw new Error('CSV file appears empty or has no transaction rows.');
  }

  const headers = matrix[0];
  const rawRows = matrix.slice(1);
  const lower = headers.map((h) => h.toLowerCase().trim());

  const wsDateIdx = lower.findIndex((h) => h === 'date' || h === 'transaction_date' || h === 'transaction date');
  const wsTxIdx = lower.findIndex((h) => h === 'transaction' || h === 'transaction type' || h === 'type');
  const wsDescIdx = lower.findIndex((h) => h === 'description' || h === 'merchant' || h === 'details' || h === 'memo' || h === 'payee');
  const wsAmtIdx = lower.findIndex((h) => h === 'amount' || h === 'value');

  const isWealthSimple =
    wsDateIdx !== -1 &&
    wsDescIdx !== -1 &&
    wsAmtIdx !== -1 &&
    (wsTxIdx !== -1 || lower.includes('balance') || lower.includes('currency'));

  if (isWealthSimple) {
    return {
      format: 'wealthsimple',
      headers,
      rawRows,
      detectedMapping: {
        dateCol: wsDateIdx,
        descriptionCol: wsDescIdx,
        amountCol: wsAmtIdx,
        debitCol: -1,
        creditCol: -1,
        typeCol: wsTxIdx,
        invertSign: false,
      },
    };
  }

  const dateCol = lower.findIndex((h) => /date|posted/.test(h));
  const descriptionCol = lower.findIndex((h) => /desc|merchant|payee|name|memo|particular|narrative/.test(h));
  const amountCol = lower.findIndex((h) => /^amount$|cad|usd|total/.test(h));
  const debitCol = lower.findIndex((h) => /debit|withdrawal|outflow|spent|charge/.test(h));
  const creditCol = lower.findIndex((h) => /credit|deposit|inflow|payment/.test(h));
  const typeCol = lower.findIndex((h) => /type|transaction/.test(h));

  return {
    format: 'generic',
    headers,
    rawRows,
    detectedMapping: {
      dateCol: dateCol !== -1 ? dateCol : 0,
      descriptionCol: descriptionCol !== -1 ? descriptionCol : Math.min(1, headers.length - 1),
      amountCol: debitCol !== -1 && creditCol !== -1 ? -1 : amountCol !== -1 ? amountCol : Math.min(2, headers.length - 1),
      debitCol,
      creditCol,
      typeCol,
      invertSign: false,
    },
  };
}

export function detectCsvStructure(text: string): CsvParseResult {
  return analyzeCsvMatrix(parseCsvMatrix(text));
}

export async function detectCsvStructureAsync(
  text: string,
  onProgress?: ImportProgressCallback,
  signal?: AbortSignal
): Promise<CsvParseResult> {
  const matrix = await parseCsvMatrixAsync(text, onProgress, signal);
  return analyzeCsvMatrix(matrix);
}

export function normalizeDateString(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // YYYYMMDD (OFX / QFX)
  const compactMatch = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (compactMatch) {
    const [, y, m, d] = compactMatch;
    return `${y}-${m}-${d}`;
  }

  // MM/DD/YYYY or DD/MM/YYYY
  const slashMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const y = slashMatch[3];
    const month = a > 12 ? b : a;
    const day = a > 12 ? a : b;
    return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // Fallback JS Date parse (e.g., "Nov 14, 2026")
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return null;
}

export function parseNumericAmount(raw: string): number | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  const isParenNegative = cleaned.startsWith('(') && cleaned.endsWith(')');
  const numericStr = cleaned.replace(/[,$\s()CADUSD]/gi, '');
  if (!numericStr || numericStr === '-') return null;
  const val = Number(numericStr);
  if (Number.isNaN(val)) return null;
  return isParenNegative ? -Math.abs(val) : val;
}

export function createImportHash(date: string, amount: number, description: string, fitId?: string): string {
  if (fitId) {
    return `fitid:${fitId.trim()}`;
  }
  const normalizedDesc = description.toLowerCase().replace(/\s+/g, ' ').trim();
  return `${date}|${amount.toFixed(2)}|${normalizedDesc}`;
}

function parseSingleCsvRow(
  cols: string[],
  mapping: CsvColumnMapping,
  accountName: string,
  existingHashes: Set<string>,
  preparedRules: ReturnType<typeof prepareRules>,
  cashbackCategoryId: string | null,
  excludedCategoryId: string | null
): ParsedImportRow | null {
  const rawDate = cols[mapping.dateCol] ?? '';
  const date = normalizeDateString(rawDate);
  if (!date) return null;

  const rawDesc = (cols[mapping.descriptionCol] ?? '').trim();
  const rawType = mapping.typeCol >= 0 ? (cols[mapping.typeCol] ?? '').trim() : '';
  const description = rawDesc || rawType || 'Bank Transaction';

  let amount: number | null = null;
  if (mapping.amountCol >= 0) {
    amount = parseNumericAmount(cols[mapping.amountCol] ?? '');
    if (amount !== null && rawType) {
      const upperType = rawType.toUpperCase();
      if (
        amount > 0 &&
        ['SPEND', 'E_TRFOUT', 'WITHDRAWAL', 'FEE', 'DEBIT', 'PURCHASE'].includes(upperType)
      ) {
        amount = -amount;
      } else if (
        amount < 0 &&
        ['DEPOSIT', 'E_TRFIN', 'CASHBACK', 'INT', 'REFUND'].includes(upperType)
      ) {
        amount = Math.abs(amount);
      }
    }
  } else {
    const debit = mapping.debitCol >= 0 ? parseNumericAmount(cols[mapping.debitCol] ?? '') : null;
    const credit = mapping.creditCol >= 0 ? parseNumericAmount(cols[mapping.creditCol] ?? '') : null;
    if (debit && debit !== 0) {
      amount = -Math.abs(debit);
    } else if (credit && credit !== 0) {
      amount = Math.abs(credit);
    } else if (debit === 0 || credit === 0) {
      amount = 0;
    }
  }

  if (amount === null) return null;
  if (mapping.invertSign) {
    amount = -amount;
  }

  const importHash = createImportHash(date, amount, description);
  const isDuplicate = existingHashes.has(importHash);

  const matchedRule = matchTransactionAgainstPreparedRules(description, amount, preparedRules);
  let suggestedCategoryId = matchedRule?.categoryId ?? null;

  if (!suggestedCategoryId && rawType) {
    const upperType = rawType.toUpperCase();
    if (upperType === 'CASHBACK' && cashbackCategoryId) {
      suggestedCategoryId = cashbackCategoryId;
    } else if (['BUY', 'SELL', 'DIV', 'LOAN', 'TRANSFER'].includes(upperType) && excludedCategoryId) {
      suggestedCategoryId = excludedCategoryId;
    }
  }

  return {
    tempId: generateId('imp'),
    date,
    description,
    originalDescription: description,
    amount,
    account: accountName,
    source: 'csv',
    importHash,
    suggestedCategoryId,
    matchedRuleId: matchedRule?.id,
    isDuplicate,
    selected: !isDuplicate,
    rawMeta: rawType || undefined,
  };
}

function getCsvFallbackCategoryIds(categories: Category[]) {
  const cbCat = categories.find(
    (c) =>
      c.id === 'hb_cat_166' ||
      c.id === 'cat_inc_cashback' ||
      c.name.toLowerCase().includes('cashback') ||
      c.name.toLowerCase().includes('cash back')
  );
  const excCat = categories.find((c) => c.type === 'excluded');
  return {
    cashbackCategoryId: cbCat?.id ?? null,
    excludedCategoryId: excCat?.id ?? null,
  };
}

export function buildRowsFromCsv(
  parseResult: CsvParseResult,
  mapping: CsvColumnMapping,
  accountName: string,
  existingTransactions: Transaction[],
  rules: CategorizationRule[],
  categories: Category[]
): ParsedImportRow[] {
  const existingHashes = new Set(existingTransactions.map((t) => t.importHash));
  const preparedRules = prepareRules(rules, categories);
  const { cashbackCategoryId, excludedCategoryId } = getCsvFallbackCategoryIds(categories);
  const rows: ParsedImportRow[] = [];

  for (const cols of parseResult.rawRows) {
    const row = parseSingleCsvRow(
      cols,
      mapping,
      accountName,
      existingHashes,
      preparedRules,
      cashbackCategoryId,
      excludedCategoryId
    );
    if (row) rows.push(row);
  }

  return rows;
}

export async function buildRowsFromCsvAsync(
  parseResult: CsvParseResult,
  mapping: CsvColumnMapping,
  accountName: string,
  existingTransactions: Transaction[],
  rules: CategorizationRule[],
  categories: Category[],
  onProgress?: ImportProgressCallback,
  signal?: AbortSignal,
  basePercent = 45
): Promise<ParsedImportRow[]> {
  const existingHashes = new Set(existingTransactions.map((t) => t.importHash));
  const preparedRules = prepareRules(rules, categories);
  const { cashbackCategoryId, excludedCategoryId } = getCsvFallbackCategoryIds(categories);

  const total = parseResult.rawRows.length;
  const rows: ParsedImportRow[] = [];
  let sliceStart = performance.now();

  onProgress?.({
    phase: 'Auto-categorizing CSV transactions…',
    processed: 0,
    total,
    percent: basePercent,
  });

  for (let i = 0; i < total; i += 1) {
    if ((i & 127) === 127) {
      if (signal?.aborted) throw new DOMException('Import cancelled', 'AbortError');
      if (performance.now() - sliceStart >= SLICE_BUDGET_MS) {
        const ratio = total > 0 ? i / total : 1;
        onProgress?.({
          phase: 'Auto-categorizing CSV transactions…',
          processed: i,
          total,
          percent: Math.min(99, Math.round(basePercent + ratio * (100 - basePercent))),
        });
        await yieldToMain();
        if (signal?.aborted) throw new DOMException('Import cancelled', 'AbortError');
        sliceStart = performance.now();
      }
    }

    const row = parseSingleCsvRow(
      parseResult.rawRows[i],
      mapping,
      accountName,
      existingHashes,
      preparedRules,
      cashbackCategoryId,
      excludedCategoryId
    );
    if (row) rows.push(row);
  }

  onProgress?.({
    phase: 'CSV ready',
    processed: total,
    total,
    percent: 100,
  });

  return rows;
}

function extractOfxTag(block: string, tagName: string): string {
  const xmlRe = new RegExp(`<${tagName}>([^<\\r\\n]+)</${tagName}>`, 'i');
  const xmlMatch = block.match(xmlRe);
  if (xmlMatch) return xmlMatch[1].trim();

  const sgmlRe = new RegExp(`<${tagName}>([^<\\r\\n]+)`, 'i');
  const sgmlMatch = block.match(sgmlRe);
  return sgmlMatch ? sgmlMatch[1].trim() : '';
}

export interface QfxParseResult {
  suggestedAccount: string;
  rows: ParsedImportRow[];
}

function parseSingleQfxBlock(
  block: string,
  accountName: string,
  existingHashes: Set<string>,
  preparedRules: ReturnType<typeof prepareRules>
): ParsedImportRow | null {
  const dtPosted = extractOfxTag(block, 'DTPOSTED');
  const date = normalizeDateString(dtPosted);
  if (!date) return null;

  const amtRaw = extractOfxTag(block, 'TRNAMT');
  const amount = parseNumericAmount(amtRaw);
  if (amount === null) return null;

  const name = extractOfxTag(block, 'NAME');
  const memo = extractOfxTag(block, 'MEMO');
  const fitId = extractOfxTag(block, 'FITID');
  const trnType = extractOfxTag(block, 'TRNTYPE');

  let description = name;
  if (memo && memo.toLowerCase() !== name.toLowerCase()) {
    description = name ? `${name} — ${memo}` : memo;
  }
  if (!description) {
    description = trnType || 'QFX Transaction';
  }

  const importHash = createImportHash(date, amount, description, fitId || undefined);
  const fallbackHash = createImportHash(date, amount, description);
  const isDuplicate = existingHashes.has(importHash) || existingHashes.has(fallbackHash);

  const matchedRule = matchTransactionAgainstPreparedRules(description, amount, preparedRules);

  return {
    tempId: generateId('qfx'),
    date,
    description,
    originalDescription: description,
    amount,
    account: accountName,
    source: 'qfx',
    importHash,
    suggestedCategoryId: matchedRule?.categoryId ?? null,
    matchedRuleId: matchedRule?.id,
    isDuplicate,
    selected: !isDuplicate,
    rawMeta: trnType || undefined,
  };
}

export function parseQfxFile(
  content: string,
  accountOverride: string | undefined,
  existingTransactions: Transaction[],
  rules: CategorizationRule[],
  categories: Category[]
): QfxParseResult {
  const org = extractOfxTag(content, 'ORG');
  const acctId = extractOfxTag(content, 'ACCTID');
  const maskedAcct = acctId ? `••${acctId.slice(-4)}` : '';
  const detectedAccount = [org, maskedAcct].filter(Boolean).join(' ') || 'QFX Account';
  const accountName = accountOverride?.trim() || detectedAccount;

  const existingHashes = new Set(existingTransactions.map((t) => t.importHash));
  const preparedRules = prepareRules(rules, categories);

  const trnMatches = content.match(/<STMTTRN>[\s\S]*?(?:<\/STMTTRN>|(?=<STMTTRN>|<\/BANKTRANLIST>))/gi);
  if (!trnMatches || trnMatches.length === 0) {
    throw new Error('No <STMTTRN> transactions found inside this QFX/OFX file.');
  }

  const rows: ParsedImportRow[] = [];

  for (const block of trnMatches) {
    const row = parseSingleQfxBlock(block, accountName, existingHashes, preparedRules);
    if (row) rows.push(row);
  }

  return {
    suggestedAccount: detectedAccount,
    rows,
  };
}

export async function parseQfxFileAsync(
  content: string,
  accountOverride: string | undefined,
  existingTransactions: Transaction[],
  rules: CategorizationRule[],
  categories: Category[],
  onProgress?: ImportProgressCallback,
  signal?: AbortSignal
): Promise<QfxParseResult> {
  const org = extractOfxTag(content, 'ORG');
  const acctId = extractOfxTag(content, 'ACCTID');
  const maskedAcct = acctId ? `••${acctId.slice(-4)}` : '';
  const detectedAccount = [org, maskedAcct].filter(Boolean).join(' ') || 'QFX Account';
  const accountName = accountOverride?.trim() || detectedAccount;

  onProgress?.({
    phase: 'Scanning QFX / OFX blocks…',
    processed: 0,
    total: 100,
    percent: 5,
  });

  const existingHashes = new Set(existingTransactions.map((t) => t.importHash));
  const preparedRules = prepareRules(rules, categories);

  const trnMatches = content.match(/<STMTTRN>[\s\S]*?(?:<\/STMTTRN>|(?=<STMTTRN>|<\/BANKTRANLIST>))/gi);
  if (!trnMatches || trnMatches.length === 0) {
    throw new Error('No <STMTTRN> transactions found inside this QFX/OFX file.');
  }

  const total = trnMatches.length;
  const rows: ParsedImportRow[] = [];
  let sliceStart = performance.now();

  for (let i = 0; i < total; i += 1) {
    if ((i & 127) === 127) {
      if (signal?.aborted) throw new DOMException('Import cancelled', 'AbortError');
      if (performance.now() - sliceStart >= SLICE_BUDGET_MS) {
        onProgress?.({
          phase: 'Parsing & matching QFX transactions…',
          processed: i,
          total,
          percent: Math.min(99, Math.round(10 + (i / total) * 90)),
        });
        await yieldToMain();
        if (signal?.aborted) throw new DOMException('Import cancelled', 'AbortError');
        sliceStart = performance.now();
      }
    }

    const row = parseSingleQfxBlock(trnMatches[i], accountName, existingHashes, preparedRules);
    if (row) rows.push(row);
  }

  onProgress?.({
    phase: 'QFX ready',
    processed: total,
    total,
    percent: 100,
  });

  return {
    suggestedAccount: detectedAccount,
    rows,
  };
}
