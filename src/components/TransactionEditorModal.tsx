import React, { useEffect, useState } from 'react';
import { Sparkles, Trash2, X } from 'lucide-react';
import { Category, Transaction } from '../types/finance';
import { suggestKeywordFromDescription } from '../utils/categorizer';
import { CategorySelect } from './CategorySelect';

interface TransactionEditorModalProps {
  open: boolean;
  transaction: Transaction | null; // null = creating a new manual transaction
  title?: string;
  categories: Category[];
  accounts: string[];
  onClose: () => void;
  onSave: (data: Omit<Transaction, 'id' | 'importHash' | 'source' | 'originalDescription'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
  onCreateRuleFromTransaction?: (keyword: string, categoryId: string, appliesTo: 'expense' | 'income' | 'all') => void;
}

export function TransactionEditorModal({
  open,
  transaction,
  title,
  categories,
  accounts,
  onClose,
  onSave,
  onDelete,
  onCreateRuleFromTransaction,
}: TransactionEditorModalProps) {
  const [date, setDate] = useState('');
  const [description, setDescription] = useState('');
  const [direction, setDirection] = useState<'expense' | 'income'>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [selectedAccountOption, setSelectedAccountOption] = useState('');
  const [newAccountName, setNewAccountName] = useState('');
  const [notes, setNotes] = useState('');
  const [ruleKeyword, setRuleKeyword] = useState('');
  const [showRuleCreator, setShowRuleCreator] = useState(false);
  const [ruleFeedback, setRuleFeedback] = useState<string | null>(null);

  const isCreatingNewAccount = selectedAccountOption === '__new__';
  const resolvedAccount = isCreatingNewAccount
    ? newAccountName.trim()
    : selectedAccountOption.trim();

  useEffect(() => {
    if (!open) return;
    setShowRuleCreator(false);
    setRuleFeedback(null);
    if (transaction) {
      setDate(transaction.date);
      setDescription(transaction.description);
      setDirection(transaction.amount >= 0 ? 'income' : 'expense');
      setAmountInput(Math.abs(transaction.amount).toFixed(2));
      setCategoryId(transaction.categoryId);
      const txAccount = transaction.account?.trim() || '';
      if (txAccount && accounts.includes(txAccount)) {
        setSelectedAccountOption(txAccount);
        setNewAccountName('');
      } else if (txAccount) {
        setSelectedAccountOption('__new__');
        setNewAccountName(txAccount);
      } else {
        setSelectedAccountOption('');
        setNewAccountName('');
      }
      setNotes(transaction.notes);
      setRuleKeyword(suggestKeywordFromDescription(transaction.description));
    } else {
      const today = new Date().toISOString().slice(0, 10);
      setDate(today);
      setDescription('');
      setDirection('expense');
      setAmountInput('');
      setCategoryId(null);
      setSelectedAccountOption('');
      setNewAccountName('');
      setNotes('');
      setRuleKeyword('');
    }
  }, [open, transaction, accounts]);

  if (!open) return null;

  const parsedMagnitude = Math.abs(Number(amountInput));
  const isValid =
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    description.trim().length > 0 &&
    !Number.isNaN(parsedMagnitude) &&
    parsedMagnitude > 0 &&
    resolvedAccount.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    const signedAmount = direction === 'expense' ? -parsedMagnitude : parsedMagnitude;
    onSave(
      {
        date,
        description: description.trim(),
        amount: signedAmount,
        categoryId,
        account: resolvedAccount,
        notes: notes.trim(),
      },
      transaction?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-editor-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h2
            id="tx-editor-title"
            className="font-display font-semibold text-base text-slate-900 dark:text-slate-100"
          >
            {transaction ? 'Edit Transaction' : title ?? 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="min-w-[38px] min-h-[38px] -mr-1 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-3 thin-scrollbar">
          {/* Flow segmented switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
            <button
              type="button"
              onClick={() => setDirection('expense')}
              className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
                direction === 'expense'
                  ? 'bg-white dark:bg-[#1B2329] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Expense / Outflow
            </button>
            <button
              type="button"
              onClick={() => setDirection('income')}
              className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
                direction === 'income'
                  ? 'bg-white dark:bg-[#1B2329] text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Income / Inflow
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full min-h-[44px] bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Description
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Merchant or description"
              className="w-full min-h-[44px] bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
            {transaction && transaction.originalDescription !== description && (
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Original: {transaction.originalDescription}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Category
              </label>
              <CategorySelect
                categories={categories}
                value={categoryId}
                onChange={setCategoryId}
                className="w-full min-h-[44px]"
                ariaLabel="Transaction category"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Account
              </label>
              <select
                required
                aria-label="Transaction account"
                value={selectedAccountOption}
                onChange={(e) => setSelectedAccountOption(e.target.value)}
                className={`w-full min-h-[44px] bg-white dark:bg-[#1B2329] border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30 ${
                  selectedAccountOption === ''
                    ? 'border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                    : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                }`}
              >
                <option value="">Select an account…</option>
                {accounts.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
                <option value="__new__">+ Create new account…</option>
              </select>
              {isCreatingNewAccount && (
                <input
                  type="text"
                  required
                  autoFocus
                  value={newAccountName}
                  onChange={(e) => setNewAccountName(e.target.value)}
                  placeholder="Enter new account name"
                  aria-label="New account name"
                  className="mt-2 w-full min-h-[40px] bg-white dark:bg-[#1B2329] border border-blue-500/60 dark:border-blue-500/60 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note or split memo"
              className="w-full min-h-[44px] bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>

          {/* 1-click Auto-Categorization Rule builder */}
          {onCreateRuleFromTransaction && categoryId && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              {!showRuleCreator ? (
                <button
                  type="button"
                  onClick={() => {
                    setRuleKeyword(suggestKeywordFromDescription(description));
                    setShowRuleCreator(true);
                  }}
                  className="inline-flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline py-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Create auto-categorization rule from this transaction
                </button>
              ) : (
                <div className="bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900 rounded-xl p-3.5 space-y-2.5">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    Always match descriptions containing:
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ruleKeyword}
                      onChange={(e) => setRuleKeyword(e.target.value)}
                      className="flex-1 min-h-[38px] bg-white dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!ruleKeyword.trim() || !categoryId) return;
                        onCreateRuleFromTransaction(ruleKeyword.trim(), categoryId, direction);
                        setRuleFeedback('Rule saved & applied to matching uncategorized items.');
                        setShowRuleCreator(false);
                      }}
                      className="min-h-[38px] px-3.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap"
                    >
                      Save Rule
                    </button>
                  </div>
                </div>
              )}
              {ruleFeedback && (
                <p className="mt-2 text-xs text-blue-600 dark:text-blue-400 font-medium">
                  {ruleFeedback}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800 pb-safe">
            {transaction && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(transaction.id);
                  onClose();
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isValid}
                className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                Save Transaction
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
