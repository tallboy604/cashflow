export type FlowType = 'income' | 'expense' | 'excluded';

export interface Category {
  id: string;
  name: string;
  type: FlowType;
  parentId: string | null;
  sortOrder: number;
}

export type RuleMatchType = 'contains' | 'startsWith' | 'regex';
export type RuleAppliesTo = 'all' | 'expense' | 'income';

export interface CategorizationRule {
  id: string;
  keyword: string;
  matchType: RuleMatchType;
  appliesTo: RuleAppliesTo;
  categoryId: string;
  priority: number;
  enabled: boolean;
}

export type TransactionSource = 'csv' | 'qfx' | 'xhb' | 'manual';

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  originalDescription: string;
  /** Signed amount: positive for inflows/refunds, negative for outflows/expenses */
  amount: number;
  account: string;
  categoryId: string | null;
  notes: string;
  source: TransactionSource;
  importHash: string;
  autoMatchedRuleId?: string;
}

export type AccountType = 'cash' | 'chequing_savings' | 'credit' | 'investment';

export interface LedgerDocument {
  version: number;
  updatedAt: string;
  currency: string;
  categories: Category[];
  rules: CategorizationRule[];
  transactions: Transaction[];
  closedAccounts?: string[];
  accountTypes?: Record<string, AccountType>;
}

export interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
}

export interface ParsedImportRow {
  tempId: string;
  date: string;
  description: string;
  originalDescription: string;
  amount: number;
  account: string;
  source: TransactionSource;
  importHash: string;
  suggestedCategoryId: string | null;
  sourceCategoryId?: string | null;
  matchedRuleId?: string;
  isDuplicate: boolean;
  duplicateSource?: 'ledger' | 'batch';
  selected: boolean;
  rawMeta?: string;
}

export interface DrillDownContext {
  title: string;
  subtitle: string;
  year?: number | 'all';
  month?: number | null; // 0..11
  months?: number[]; // optional multi-month filter (0..11)
  categoryId?: string | 'uncategorized' | null;
  categoryIds?: Array<string | 'uncategorized'>; // optional multi-category filter
  includeChildren?: boolean;
  flowType?: FlowType | 'all';
  account?: string | null;
  includeExcluded?: boolean;
}
