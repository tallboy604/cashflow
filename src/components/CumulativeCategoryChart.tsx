import { useEffect, useMemo, useState } from 'react';
import { MatrixRow } from '../utils/cashflowMatrix';
import { formatCurrency, FULL_MONTH_NAMES, MONTH_NAMES } from '../utils/defaults';

interface CumulativeCategoryChartProps {
  year: number;
  incomeRows: MatrixRow[];
  expenseRows: MatrixRow[];
  currency: string;
  onSelectCategory?: (row: MatrixRow, monthIdx: number | null) => void;
}

const LINE_COLORS = [
  '#2563eb', // blue-600
  '#e11d48', // rose-600
  '#059669', // emerald-600
  '#d97706', // amber-600
  '#7c3aed', // violet-600
  '#0284c7', // sky-600
  '#ea580c', // orange-600
  '#db2777', // pink-600
  '#4f46e5', // indigo-600
  '#65a30d', // lime-600
];

function formatCompactAxis(val: number, currency: string): string {
  const abs = Math.abs(val);
  if (abs >= 1000) {
    const k = val / 1000;
    const formatted = Math.abs(k) >= 10 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '');
    return `${currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$'}${formatted}k`;
  }
  return formatCurrency(val, currency, { wholeDollars: true });
}

export function CumulativeCategoryChart({
  year,
  incomeRows,
  expenseRows,
  currency,
  onSelectCategory,
}: CumulativeCategoryChartProps) {
  const [flow, setFlow] = useState<'expense' | 'income'>('expense');
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);

  const candidateRows = useMemo(() => {
    const source = flow === 'expense' ? expenseRows : incomeRows;
    return source
      .filter((r) => !r.isChild && Math.abs(r.yearTotal) > 0.004)
      .sort((a, b) => b.yearTotal - a.yearTotal);
  }, [flow, expenseRows, incomeRows]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    return new Set(candidateRows.slice(0, 6).map((r) => r.id));
  });

  // Reset default top 6 when flow or year changes and none of the previous IDs exist
  useEffect(() => {
    setSelectedIds(new Set(candidateRows.slice(0, 6).map((r) => r.id)));
  }, [flow, year, candidateRows]);

  const toggleCategory = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        if (next.size > 1) next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const series = useMemo(() => {
    return candidateRows
      .filter((row) => selectedIds.has(row.id))
      .map((row) => {
        const idx = candidateRows.findIndex((c) => c.id === row.id);
        const cumulative: number[] = [];
        let running = 0;
        for (let m = 0; m < 12; m += 1) {
          running += row.months[m] ?? 0;
          cumulative.push(running);
        }
        return {
          row,
          color: LINE_COLORS[idx % LINE_COLORS.length],
          cumulative,
        };
      });
  }, [candidateRows, selectedIds]);

  const { yMin, yMax, ticks } = useMemo(() => {
    let minVal = 0;
    let maxVal = 100;
    for (const s of series) {
      for (const v of s.cumulative) {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
    }
    const span = Math.max(100, maxVal - minVal);
    const paddedMax = maxVal + span * 0.08;
    const paddedMin = minVal < 0 ? minVal - span * 0.05 : 0;
    const step = (paddedMax - paddedMin) / 4;
    const tickValues = [0, 1, 2, 3, 4].map((i) => paddedMin + step * i);
    return { yMin: paddedMin, yMax: paddedMax, ticks: tickValues };
  }, [series]);

  const fmt = (val: number) => formatCurrency(val, currency, { wholeDollars: true });

  // SVG coordinate system
  const width = 820;
  const height = 240;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (mIdx: number) => padLeft + (mIdx / 11) * plotW;
  const getY = (val: number) => {
    const ratio = (val - yMin) / Math.max(1, yMax - yMin);
    return padTop + plotH - ratio * plotH;
  };

  return (
    <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            {year} Cumulative Category Totals
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Year-to-date running total by month · Toggle categories below to compare
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg">
            <button
              type="button"
              onClick={() => setFlow('expense')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                flow === 'expense'
                  ? 'bg-white dark:bg-[#1B2329] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Expenses
            </button>
            <button
              type="button"
              onClick={() => setFlow('income')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                flow === 'income'
                  ? 'bg-white dark:bg-[#1B2329] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Income
            </button>
          </div>

          {candidateRows.length > 6 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedIds(new Set(candidateRows.slice(0, 6).map((r) => r.id)))}
                className="px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Top 6
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set(candidateRows.map((r) => r.id)))}
                className="px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Show All
              </button>
            </div>
          )}
        </div>
      </div>

      {candidateRows.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">
          No active {flow === 'expense' ? 'expense' : 'income'} categories in {year} to chart.
        </div>
      ) : (
        <>
          {/* Hover Readout Strip */}
          <div className="min-h-[24px] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 rounded-lg px-2.5 py-1">
            {hoveredMonth !== null ? (
              <>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Through {FULL_MONTH_NAMES[hoveredMonth]} {year}:
                </span>
                {series.map((s) => (
                  <span key={s.row.id} className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="font-sans text-slate-600 dark:text-slate-300">
                      {s.row.name}:
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {fmt(s.cumulative[hoveredMonth])}
                    </span>
                  </span>
                ))}
              </>
            ) : (
              <span className="text-slate-400 dark:text-slate-500">
                Hover over any month on the chart to inspect cumulative category totals
              </span>
            )}
          </div>

          {/* SVG Chart */}
          <div className="w-full overflow-x-auto thin-scrollbar">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full min-w-[540px] h-56 sm:h-64 select-none"
              role="img"
              aria-label={`${year} cumulative category totals line chart`}
              onMouseLeave={() => setHoveredMonth(null)}
            >
              {/* Horizontal Gridlines & Y-Axis Ticks */}
              {ticks.map((tick, idx) => {
                const y = getY(tick);
                return (
                  <g key={idx}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="currentColor"
                      strokeDasharray={idx === 0 ? undefined : '3 3'}
                      className="text-slate-200 dark:text-slate-800"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
                    >
                      {formatCompactAxis(tick, currency)}
                    </text>
                  </g>
                );
              })}

              {/* Vertical Hover Crosshair */}
              {hoveredMonth !== null && (
                <line
                  x1={getX(hoveredMonth)}
                  y1={padTop}
                  x2={getX(hoveredMonth)}
                  y2={padTop + plotH}
                  stroke="currentColor"
                  strokeDasharray="3 3"
                  className="text-blue-500/60 dark:text-blue-400/60"
                />
              )}

              {/* Category Lines */}
              {series.map((s) => {
                const points = s.cumulative.map((val, mIdx) => `${getX(mIdx).toFixed(1)},${getY(val).toFixed(1)}`).join(' ');
                const isDimmed = hoveredCatId !== null && hoveredCatId !== s.row.id;
                const isActive = hoveredCatId === s.row.id;

                return (
                  <g
                    key={s.row.id}
                    style={{ opacity: isDimmed ? 0.2 : 1 }}
                    className="transition-opacity duration-150"
                  >
                    <polyline
                      fill="none"
                      stroke={s.color}
                      strokeWidth={isActive ? 3 : 2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={points}
                    />
                    {s.cumulative.map((val, mIdx) => {
                      const showDot = hoveredMonth === mIdx || mIdx === 11 || isActive;
                      if (!showDot) return null;
                      return (
                        <circle
                          key={mIdx}
                          cx={getX(mIdx)}
                          cy={getY(val)}
                          r={hoveredMonth === mIdx ? 4.2 : 2.8}
                          fill={s.color}
                          stroke="currentColor"
                          strokeWidth={1.5}
                          className="text-white dark:text-[#161D22]"
                        />
                      );
                    })}
                  </g>
                );
              })}

              {/* X-Axis Labels & Interactive Hover Columns */}
              {MONTH_NAMES.map((mLabel, mIdx) => {
                const x = getX(mIdx);
                const colWidth = plotW / 11;
                const isHovered = hoveredMonth === mIdx;

                return (
                  <g key={mLabel}>
                    <text
                      x={x}
                      y={height - 6}
                      textAnchor="middle"
                      className={`text-[10px] font-medium ${
                        isHovered
                          ? 'fill-blue-600 dark:fill-blue-400 font-semibold'
                          : 'fill-slate-500 dark:fill-slate-400'
                      }`}
                    >
                      {mLabel}
                    </text>
                    <rect
                      x={x - colWidth / 2}
                      y={padTop}
                      width={colWidth}
                      height={plotH + padBottom}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredMonth(mIdx)}
                      onClick={() => {
                        if (hoveredCatId && onSelectCategory) {
                          const found = series.find((s) => s.row.id === hoveredCatId)?.row;
                          if (found) onSelectCategory(found, mIdx);
                        }
                      }}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive Category Toggle Legend */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {candidateRows.map((row, idx) => {
              const color = LINE_COLORS[idx % LINE_COLORS.length];
              const isSelected = selectedIds.has(row.id);
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => toggleCategory(row.id)}
                  onMouseEnter={() => isSelected && setHoveredCatId(row.id)}
                  onMouseLeave={() => setHoveredCatId(null)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1.5 border transition-colors ${
                    isSelected
                      ? 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                      : 'bg-transparent border-slate-200/60 dark:border-slate-800 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: color,
                      opacity: isSelected ? 1 : 0.3,
                    }}
                  />
                  <span>{row.name}</span>
                  <span className="font-mono tabular-nums text-[10px] opacity-75">
                    {fmt(row.yearTotal)}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
