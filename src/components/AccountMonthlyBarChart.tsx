import { useMemo, useState } from 'react';
import { Banknote, CreditCard, Landmark, TrendingUp } from 'lucide-react';
import { AccountType } from '../types/finance';
import {
  formatCurrency,
  FULL_MONTH_NAMES,
  getAccountTypeLabel,
  MONTH_NAMES,
} from '../utils/defaults';

export interface AccountBarChartRow {
  account: string;
  monthCredits: number[];
  monthDebits: number[];
  monthCounts: number[];
  yearTotal: number;
  txCount: number;
  inflows: number;
  outflows: number;
}

interface AccountMonthlyBarChartProps {
  year: number;
  rows: AccountBarChartRow[];
  closedAccounts: string[];
  accountTypes: Record<string, AccountType>;
  currency: string;
  onSelectAccountMonth: (account: string, monthIdx: number | null) => void;
}

function formatCompactAxis(val: number, currency: string): string {
  const abs = Math.abs(val);
  if (abs >= 1000) {
    const k = val / 1000;
    const formatted = Math.abs(k) >= 10 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '');
    const symbol = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
    return `${symbol}${formatted}k`;
  }
  return formatCurrency(val, currency, { wholeDollars: true });
}

function niceCeiling(rawMax: number): number {
  if (rawMax <= 0) return 100;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const normalized = rawMax / magnitude;
  let step: number;
  if (normalized <= 1) step = 1;
  else if (normalized <= 1.2) step = 1.2;
  else if (normalized <= 1.5) step = 1.5;
  else if (normalized <= 2) step = 2;
  else if (normalized <= 2.5) step = 2.5;
  else if (normalized <= 3) step = 3;
  else if (normalized <= 4) step = 4;
  else if (normalized <= 5) step = 5;
  else if (normalized <= 6) step = 6;
  else if (normalized <= 8) step = 8;
  else step = 10;
  return step * magnitude;
}

export function renderAccountTypeIcon(type?: AccountType, className = 'w-4 h-4 shrink-0') {
  switch (type) {
    case 'cash':
      return <Banknote className={`${className} text-emerald-600 dark:text-emerald-400`} />;
    case 'chequing_savings':
      return <Landmark className={`${className} text-blue-600 dark:text-blue-400`} />;
    case 'credit':
      return <CreditCard className={`${className} text-rose-600 dark:text-rose-400`} />;
    case 'investment':
      return <TrendingUp className={`${className} text-violet-600 dark:text-violet-400`} />;
    default:
      return <Landmark className={`${className} text-slate-400`} />;
  }
}

const Y_TICKS = [1, 0.75, 0.5, 0.25, 0];

interface SingleAccountChartCardProps {
  year: number;
  row: AccountBarChartRow;
  isClosed: boolean;
  accountType?: AccountType;
  currency: string;
  onSelectAccountMonth: (account: string, monthIdx: number | null) => void;
}

function SingleAccountChartCard({
  year,
  row,
  isClosed,
  accountType,
  currency,
  onSelectAccountMonth,
}: SingleAccountChartCardProps) {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const maxScale = useMemo(() => {
    let rawMax = 0;
    for (let i = 0; i < 12; i += 1) {
      if (row.monthCredits[i] > rawMax) rawMax = row.monthCredits[i];
      if (row.monthDebits[i] > rawMax) rawMax = row.monthDebits[i];
    }
    return niceCeiling(rawMax);
  }, [row.monthCredits, row.monthDebits]);

  const fmt = (val: number, showPlus = false) =>
    formatCurrency(val, currency, { wholeDollars: true, showPlus });

  const typeLabel = getAccountTypeLabel(accountType);
  const inspectCredit = hoveredMonth !== null ? row.monthCredits[hoveredMonth] ?? 0 : 0;
  const inspectDebit = hoveredMonth !== null ? row.monthDebits[hoveredMonth] ?? 0 : 0;
  const inspectNet = inspectCredit - inspectDebit;
  const inspectCount = hoveredMonth !== null ? row.monthCounts[hoveredMonth] ?? 0 : 0;

  return (
    <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-3.5 space-y-2.5 flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelectAccountMonth(row.account, null)}
          className="flex items-start gap-2 min-w-0 text-left group cursor-pointer"
        >
          <span className="mt-0.5">{renderAccountTypeIcon(accountType)}</span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                {row.account}
              </span>
              {isClosed && (
                <span className="text-[10px] font-medium font-sans px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                  Closed
                </span>
              )}
            </div>
            {typeLabel && (
              <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-tight mt-0.5">
                {typeLabel}
              </p>
            )}
          </div>
        </button>

        {/* Annual Credit / Debit / Net readout */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono tabular-nums shrink-0 sm:text-right">
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
            <span className="w-2 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-500 shrink-0" />
            {fmt(row.inflows)}
          </span>
          <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400">
            <span className="w-2 h-2 rounded-xs bg-rose-600 dark:bg-rose-500 shrink-0" />
            {fmt(row.outflows)}
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span
            className={`font-semibold ${
              row.yearTotal > 0.004
                ? 'text-emerald-700 dark:text-emerald-400'
                : row.yearTotal < -0.004
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {fmt(row.yearTotal, true)}
          </span>
        </div>
      </div>

      {/* Hover / Summary Strip */}
      <div className="min-h-[26px] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 rounded-lg px-2.5 py-1">
        {hoveredMonth !== null ? (
          <>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {FULL_MONTH_NAMES[hoveredMonth]} {year}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              Cr {fmt(inspectCredit)}
            </span>
            <span className="font-mono tabular-nums text-rose-700 dark:text-rose-400">
              Dr {fmt(inspectDebit)}
            </span>
            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
              Net {fmt(inspectNet, true)}
            </span>
            <span className="font-mono tabular-nums text-slate-400 ml-auto">
              {inspectCount} tx
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
              <span className="w-2 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-500 shrink-0" />
              Credit
            </span>
            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
              <span className="w-2 h-2 rounded-xs bg-rose-600 dark:bg-rose-500 shrink-0" />
              Debit
            </span>
            <span className="text-slate-400 ml-auto font-mono tabular-nums">
              {row.txCount.toLocaleString()} tx
            </span>
          </>
        )}
      </div>

      {/* Grouped Credit vs Debit Vertical Bar Chart (Jan–Dec) */}
      {row.txCount === 0 ? (
        <div className="h-32 flex items-center justify-center text-xs text-slate-400">
          No transactions in {year}
        </div>
      ) : (
        <div className="flex gap-1.5 sm:gap-2 pt-1">
          {/* Y-Axis Labels */}
          <div className="w-9 sm:w-11 h-36 sm:h-40 flex flex-col justify-between items-end pr-0.5 text-[9px] sm:text-[10px] tracking-tight sm:tracking-normal font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0 select-none pb-5">
            {Y_TICKS.map((ratio) => {
              const isQuarter = ratio === 0.25 || ratio === 0.75;
              return (
                <span
                  key={ratio}
                  className={`leading-none whitespace-nowrap ${
                    isQuarter ? 'invisible sm:visible' : ''
                  }`}
                >
                  {formatCompactAxis(maxScale * ratio, currency)}
                </span>
              );
            })}
          </div>

          {/* Plot Area */}
          <div className="flex-1 min-w-0 relative h-36 sm:h-40 flex items-end pb-5">
            {/* Horizontal Gridlines */}
            <div className="pointer-events-none absolute inset-x-0 top-0 bottom-5 flex flex-col justify-between">
              {Y_TICKS.map((ratio) => {
                const isQuarter = ratio === 0.25 || ratio === 0.75;
                return (
                  <div
                    key={ratio}
                    className={`w-full border-t ${
                      ratio === 0
                        ? 'border-slate-300 dark:border-slate-700'
                        : 'border-dashed border-slate-200/80 dark:border-slate-800'
                    } ${isQuarter ? 'invisible sm:visible' : ''}`}
                  />
                );
              })}
            </div>

            {/* 12 Month Groups (Credit & Debit Side-by-Side) */}
            <div className="relative z-10 w-full h-full flex items-end gap-0.5 sm:gap-1.5">
              {MONTH_NAMES.map((mLabel, mIdx) => {
                const cr = row.monthCredits[mIdx] ?? 0;
                const dr = row.monthDebits[mIdx] ?? 0;
                const count = row.monthCounts[mIdx] ?? 0;
                const crPct = maxScale > 0 && cr > 0.004 ? Math.max(1.5, Math.min(100, (cr / maxScale) * 100)) : 0;
                const drPct = maxScale > 0 && dr > 0.004 ? Math.max(1.5, Math.min(100, (dr / maxScale) * 100)) : 0;
                const isHovered = hoveredMonth === mIdx;

                return (
                  <button
                    key={mLabel}
                    type="button"
                    disabled={count === 0}
                    onMouseEnter={() => setHoveredMonth(mIdx)}
                    onMouseLeave={() => setHoveredMonth(null)}
                    onClick={() => count > 0 && onSelectAccountMonth(row.account, mIdx)}
                    title={`${FULL_MONTH_NAMES[mIdx]} ${year} · ${row.account} — Credit: ${fmt(cr)}, Debit: ${fmt(dr)}`}
                    className={`flex-1 h-full flex flex-col items-center justify-end min-w-0 relative group ${
                      count > 0 ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    {/* Column hover backdrop */}
                    {isHovered && (
                      <div className="pointer-events-none absolute inset-x-[-2px] inset-y-0 rounded-t-md bg-slate-100/80 dark:bg-slate-800/50 -z-10" />
                    )}

                    {/* Paired Bars: Credit (left) & Debit (right) */}
                    <div className="w-full h-full flex items-end justify-center gap-[1px] sm:gap-[3px] px-[1px]">
                      <div
                        style={{ height: `${crPct}%` }}
                        className={`flex-1 max-w-[14px] rounded-t-xs bg-emerald-600 dark:bg-emerald-500 transition-all duration-150 ${
                          isHovered ? 'brightness-110' : ''
                        }`}
                      />
                      <div
                        style={{ height: `${drPct}%` }}
                        className={`flex-1 max-w-[14px] rounded-t-xs bg-rose-600 dark:bg-rose-500 transition-all duration-150 ${
                          isHovered ? 'brightness-110' : ''
                        }`}
                      />
                    </div>

                    {/* Month Label (Single letter on mobile, 3-letter on sm+) */}
                    <span
                      className={`h-5 flex items-center text-[9px] sm:text-[10px] font-medium shrink-0 leading-none translate-y-5 absolute bottom-0 ${
                        isHovered
                          ? 'text-blue-600 dark:text-blue-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <span className="sm:hidden">{mLabel[0]}</span>
                      <span className="hidden sm:inline">{mLabel}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AccountMonthlyBarChart({
  year,
  rows,
  closedAccounts,
  accountTypes,
  currency,
  onSelectAccountMonth,
}: AccountMonthlyBarChartProps) {
  if (rows.length === 0) return null;

  return (
    <section className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-0.5">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Credits vs Debits by Account ({year})
          </h2>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Monthly credit and debit bars for each account · Click any month or account header to inspect transactions
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {rows.map((row) => (
          <SingleAccountChartCard
            key={row.account}
            year={year}
            row={row}
            isClosed={closedAccounts.includes(row.account)}
            accountType={accountTypes[row.account]}
            currency={currency}
            onSelectAccountMonth={onSelectAccountMonth}
          />
        ))}
      </div>
    </section>
  );
}
