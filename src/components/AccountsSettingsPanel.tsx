import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, Pencil, Search, X } from 'lucide-react';
import { AccountType, Transaction } from '../types/finance';
import { ACCOUNT_TYPE_OPTIONS, formatCurrency } from '../utils/defaults';
import { AccountTypeIcon } from './AccountTypeIcon';

interface AccountsSettingsPanelProps {
  allAccounts: string[];
  transactions: Transaction[];
  closedAccounts: string[];
  accountTypes: Record<string, AccountType>;
  currency: string;
  onRenameAccount: (oldName: string, newName: string) => void;
  onSetAccountType?: (account: string, type: AccountType | null) => void;
  onToggleAccountClosed?: (account: string) => void;
  onViewAccountTransactions?: (account: string) => void;
}

export function AccountsSettingsPanel({
  allAccounts,
  transactions,
  closedAccounts,
  accountTypes,
  currency,
  onRenameAccount,
  onSetAccountType,
  onToggleAccountClosed,
  onViewAccountTransactions,
}: AccountsSettingsPanelProps) {
  const [accountSearch, setAccountSearch] = useState('');
  const [accountTypeFilter, setAccountTypeFilter] = useState<'all' | 'unassigned' | AccountType>(
    'all'
  );
  const [editingAccountName, setEditingAccountName] = useState<string | null>(null);
  const [targetAccountName, setTargetAccountName] = useState('');

  const startRenameAccount = (accountName: string) => {
    setEditingAccountName(accountName);
    setTargetAccountName(accountName);
  };

  const cancelRenameAccount = () => {
    setEditingAccountName(null);
    setTargetAccountName('');
  };

  const saveRenameAccount = (oldName: string) => {
    const trimmed = targetAccountName.trim();
    if (!trimmed || trimmed === oldName) {
      cancelRenameAccount();
      return;
    }
    onRenameAccount(oldName, trimmed);
    cancelRenameAccount();
  };

  const accountStats = useMemo(() => {
    const map = new Map<
      string,
      {
        count: number;
        inflows: number;
        outflows: number;
        net: number;
        earliestDate: string | null;
        latestDate: string | null;
      }
    >();

    for (const acct of allAccounts) {
      map.set(acct, {
        count: 0,
        inflows: 0,
        outflows: 0,
        net: 0,
        earliestDate: null,
        latestDate: null,
      });
    }

    for (let i = 0; i < transactions.length; i += 1) {
      const tx = transactions[i];
      const acct = tx.account?.trim() || 'Uncategorized Account';
      let entry = map.get(acct);
      if (!entry) {
        entry = {
          count: 0,
          inflows: 0,
          outflows: 0,
          net: 0,
          earliestDate: null,
          latestDate: null,
        };
        map.set(acct, entry);
      }
      entry.count += 1;
      entry.net += tx.amount;
      if (tx.amount > 0) entry.inflows += tx.amount;
      else entry.outflows += -tx.amount;

      if (!entry.earliestDate || tx.date < entry.earliestDate) {
        entry.earliestDate = tx.date;
      }
      if (!entry.latestDate || tx.date > entry.latestDate) {
        entry.latestDate = tx.date;
      }
    }

    return map;
  }, [allAccounts, transactions]);

  const filteredAccounts = useMemo(() => {
    const query = accountSearch.trim().toLowerCase();
    const sorted = Array.from(allAccounts).sort((a, b) => {
      const countA = accountStats.get(a)?.count ?? 0;
      const countB = accountStats.get(b)?.count ?? 0;
      return countB - countA || a.localeCompare(b);
    });

    return sorted.filter((a) => {
      if (query && !a.toLowerCase().includes(query)) return false;
      const t = accountTypes[a] ?? null;
      if (accountTypeFilter === 'unassigned') return t === null;
      if (accountTypeFilter !== 'all') return t === accountTypeFilter;
      return true;
    });
  }, [allAccounts, accountSearch, accountStats, accountTypeFilter, accountTypes]);

  const fmt = (amount: number, showPlus = false) =>
    formatCurrency(amount, currency, { wholeDollars: true, showPlus });

  return (
    <div className="space-y-3.5">
      <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Manage Accounts
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Assign account types, rename accounts to update all transactions, or mark accounts as
            closed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by account type"
            value={accountTypeFilter}
            onChange={(e) =>
              setAccountTypeFilter(e.target.value as 'all' | 'unassigned' | AccountType)
            }
            className="min-h-[34px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          >
            <option value="all">All types</option>
            {ACCOUNT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
            <option value="unassigned">Unassigned</option>
          </select>

          <div className="relative min-w-[160px] flex-1 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Filter accounts…"
              value={accountSearch}
              onChange={(e) => setAccountSearch(e.target.value)}
              className="w-full min-h-[34px] pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {filteredAccounts.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {accountSearch || accountTypeFilter !== 'all'
                ? 'No accounts match your filter.'
                : 'No accounts found in your ledger.'}
            </div>
          ) : (
            filteredAccounts.map((account) => {
              const stats = accountStats.get(account);
              const isEditing = editingAccountName === account;
              const targetConflict =
                targetAccountName.trim() &&
                targetAccountName.trim().toLowerCase() !== account.toLowerCase() &&
                allAccounts.some(
                  (a) => a.toLowerCase() === targetAccountName.trim().toLowerCase()
                );

              return (
                <div
                  key={account}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    {isEditing ? (
                      <div className="space-y-2 max-w-md">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                          Rename Account
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={targetAccountName}
                            onChange={(e) => setTargetAccountName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveRenameAccount(account);
                              if (e.key === 'Escape') cancelRenameAccount();
                            }}
                            className="flex-1 min-h-[36px] bg-slate-50 dark:bg-[#1B2329] border border-blue-600 rounded-xl px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                          />
                          <button
                            type="button"
                            disabled={!targetAccountName.trim()}
                            onClick={() => saveRenameAccount(account)}
                            className="min-h-[36px] px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={cancelRenameAccount}
                            className="min-h-[36px] px-2.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {targetConflict && (
                          <div className="flex items-start gap-1.5 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-[11px] text-amber-800 dark:text-amber-300">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                            <span>
                              An account named &quot;{targetAccountName.trim()}&quot; already exists.
                              Saving will merge all {stats?.count ?? 0} transactions from &quot;
                              {account}&quot; into &quot;{targetAccountName.trim()}&quot;.
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <AccountTypeIcon type={accountTypes[account]} />
                        <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">
                          {account}
                        </span>
                        {closedAccounts.includes(account) && (
                          <span className="text-[10px] font-medium font-sans px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                            Closed
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      <span>
                        {stats?.count.toLocaleString() ?? 0} transaction
                        {stats?.count === 1 ? '' : 's'}
                      </span>
                      {stats?.earliestDate && stats?.latestDate && (
                        <>
                          <span>·</span>
                          <span>
                            {stats.earliestDate} to {stats.latestDate}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          (stats?.net ?? 0) >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        Net: {fmt(stats?.net ?? 0, true)}
                      </span>
                    </div>
                  </div>

                  {!isEditing && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                      {onSetAccountType && (
                        <select
                          aria-label={`Account type for ${account}`}
                          value={accountTypes[account] ?? ''}
                          onChange={(e) =>
                            onSetAccountType(
                              account,
                              e.target.value ? (e.target.value as AccountType) : null
                            )
                          }
                          className="min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/30 cursor-pointer"
                        >
                          <option value="">Type: Unassigned</option>
                          {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      )}

                      {onToggleAccountClosed && (
                        <button
                          type="button"
                          onClick={() => onToggleAccountClosed(account)}
                          className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                            closedAccounts.includes(account)
                              ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {closedAccounts.includes(account) ? 'Reopen Account' : 'Mark as Closed'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => startRenameAccount(account)}
                        className="min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5 text-slate-400" />
                        <span>Rename</span>
                      </button>

                      {onViewAccountTransactions && (
                        <button
                          type="button"
                          onClick={() => onViewAccountTransactions(account)}
                          className="min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center gap-1 transition-colors"
                        >
                          <span>View Txs</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
