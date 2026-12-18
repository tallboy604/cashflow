import { CategorizationRule, Category, Transaction } from '../types/finance';

export interface PreparedRule {
  rule: CategorizationRule;
  appliesTo: 'all' | 'expense' | 'income';
  matchType: 'contains' | 'startsWith' | 'regex';
  regex?: RegExp;
  terms?: string[];
}

export function compileRule(rule: CategorizationRule): PreparedRule {
  const trimmed = rule.keyword.trim();
  if (rule.matchType === 'regex') {
    let regex: RegExp | undefined;
    try {
      regex = new RegExp(trimmed, 'i');
    } catch {
      // invalid regex fallback
    }
    return { rule, appliesTo: rule.appliesTo, matchType: 'regex', regex };
  }

  const terms = trimmed
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  return {
    rule,
    appliesTo: rule.appliesTo,
    matchType: rule.matchType,
    terms,
  };
}

/**
 * Pre-compiles and filters rules once to enable high-speed batch matching over 10k+ items
 */
export function prepareRules(
  rules: CategorizationRule[],
  categories: Category[]
): PreparedRule[] {
  const validCategoryIds = new Set(categories.map((c) => c.id));
  const sorted = [...rules]
    .filter((r) => r.enabled && r.keyword.trim().length > 0 && validCategoryIds.has(r.categoryId))
    .sort((a, b) => a.priority - b.priority);

  return sorted.map(compileRule);
}

export function doesPreparedRuleMatch(
  prep: PreparedRule,
  descTrimmed: string,
  descLower: string,
  flowDirection: 'income' | 'expense'
): boolean {
  if (prep.appliesTo !== 'all' && prep.appliesTo !== flowDirection) {
    return false;
  }

  if (prep.matchType === 'regex') {
    return Boolean(prep.regex && prep.regex.test(descTrimmed));
  }

  const terms = prep.terms;
  if (!terms || terms.length === 0) return false;

  if (prep.matchType === 'startsWith') {
    for (let i = 0; i < terms.length; i += 1) {
      if (descLower.startsWith(terms[i])) return true;
    }
    return false;
  }

  for (let i = 0; i < terms.length; i += 1) {
    if (descLower.includes(terms[i])) return true;
  }
  return false;
}

export function matchTransactionAgainstPreparedRules(
  description: string,
  amount: number,
  preparedRules: PreparedRule[]
): CategorizationRule | null {
  const flowDirection = amount >= 0 ? 'income' : 'expense';
  const descTrimmed = description.trim();
  const descLower = descTrimmed.toLowerCase();

  for (const prep of preparedRules) {
    if (doesPreparedRuleMatch(prep, descTrimmed, descLower, flowDirection)) {
      return prep.rule;
    }
  }

  return null;
}

export function matchTransactionAgainstRules(
  description: string,
  amount: number,
  rules: CategorizationRule[],
  categories: Category[]
): CategorizationRule | null {
  const prepared = prepareRules(rules, categories);
  return matchTransactionAgainstPreparedRules(description, amount, prepared);
}

export interface AutoCategorizeMatch {
  transactionId: string;
  date: string;
  description: string;
  amount: number;
  previousCategoryId: string | null;
  newCategoryId: string;
  matchedRuleId: string;
  matchedRuleKeyword: string;
}

export function previewRulesOnTransactions(
  transactions: Transaction[],
  rules: CategorizationRule[],
  categories: Category[],
  overwriteExisting = false
): { updated: Transaction[]; matchedCount: number; matches: AutoCategorizeMatch[] } {
  const prepared = prepareRules(rules, categories);
  let matchedCount = 0;
  const matches: AutoCategorizeMatch[] = [];

  const updated = transactions.map((tx) => {
    if (!overwriteExisting && tx.categoryId !== null) {
      return tx;
    }
    const matched = matchTransactionAgainstPreparedRules(tx.description, tx.amount, prepared);
    if (matched) {
      matchedCount += 1;
      matches.push({
        transactionId: tx.id,
        date: tx.date,
        description: tx.description,
        amount: tx.amount,
        previousCategoryId: tx.categoryId,
        newCategoryId: matched.categoryId,
        matchedRuleId: matched.id,
        matchedRuleKeyword: matched.keyword,
      });
      return {
        ...tx,
        categoryId: matched.categoryId,
        autoMatchedRuleId: matched.id,
      };
    }
    return tx;
  });

  return { updated, matchedCount, matches };
}

export function applyRulesToTransactions(
  transactions: Transaction[],
  rules: CategorizationRule[],
  categories: Category[],
  overwriteExisting = false
): { updated: Transaction[]; matchedCount: number } {
  const { updated, matchedCount } = previewRulesOnTransactions(
    transactions,
    rules,
    categories,
    overwriteExisting
  );
  return { updated, matchedCount };
}

/**
 * Extracts a clean suggested keyword from a noisy bank description
 * e.g., "LOBLAWS #1042 TORONTO ON" -> "LOBLAWS"
 *       "UBER *TRIP 8H2K" -> "UBER"
 */
export function suggestKeywordFromDescription(description: string): string {
  const cleaned = description
    .replace(/\b\d{4,}\b/g, ' ')
    .replace(/[#*].*$/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return description.trim().slice(0, 24);

  const words = cleaned.split(' ').filter((w) => w.length > 1 && !/^\d+$/.test(w));
  if (words.length === 0) return cleaned.slice(0, 24);
  if (words.length === 1) return words[0];
  if (words[0].length <= 3 && words.length >= 2) {
    return `${words[0]} ${words[1]}`;
  }
  return words[0];
}
