import { Category, Transaction } from '../types/finance';

export interface CategoryYearStat {
  year: number;
  total: number;
  monthlyAvg: number;
  activeMonths: number;
  txCount: number;
}

export interface CategoryComparisonRow {
  id: string;
  name: string;
  isParent: boolean;
  isChild: boolean;
  isUncategorized?: boolean;
  parentId: string | null;
  flow: 'income' | 'expense';
  sortOrder: number;
  /** Stats keyed by year */
  byYear: Map<number, CategoryYearStat>;
  focusYearAvg: number;
  prevYearAvg: number | null;
  priorYearsAvg: number | null;
  diffVsPrevYear: number | null;
  percentChangeVsPrevYear: number | null;
  diffVsPriorYearsAvg: number | null;
  percentChangeVsPriorYearsAvg: number | null;
  hasActivityAnyYear: boolean;
  hasActivityFocusYear: boolean;
  maxMonthlyAvg: number;
}

export interface MultiYearComparisonSummary {
  focusYear: number;
  immediatePriorYear: number | null;
  comparedYears: number[];
  expenseRows: CategoryComparisonRow[];
  incomeRows: CategoryComparisonRow[];
  // Totals by year
  totalExpensesByYear: Map<number, number>;
  totalIncomeByYear: Map<number, number>;
  monthlyAvgExpensesByYear: Map<number, number>;
  monthlyAvgIncomeByYear: Map<number, number>;
  monthlyAvgNetByYear: Map<number, number>;
  activeMonthsByYear: Map<number, number>;
  // Focus vs immediate prior year totals
  focusExpenseMonthlyAvg: number;
  prevExpenseMonthlyAvg: number | null;
  expenseMonthlyDiff: number | null;
  expenseMonthlyPercent: number | null;
  focusIncomeMonthlyAvg: number;
  prevIncomeMonthlyAvg: number | null;
  incomeMonthlyDiff: number | null;
  incomeMonthlyPercent: number | null;
  focusNetMonthlyAvg: number;
  prevNetMonthlyAvg: number | null;
  netMonthlyDiff: number | null;
  // Highlights
  topExpenseIncreases: CategoryComparisonRow[];
  topExpenseDecreases: CategoryComparisonRow[];
}

export interface ComparisonOptions {
  calculationBasis?: 'active' | 'calendar';
  selectedCategoryIds?: Set<string>;
}

const UNCATEGORIZED_FILTER_KEY = '__UNCATEGORIZED__';

/**
 * Computes multi-year average monthly cashflow comparison per category
 */
export function computeCategoryMultiYearComparison(
  transactionsByYear: Map<number, Transaction[]>,
  categories: Category[],
  focusYear: number,
  selectedYears: number[],
  options?: ComparisonOptions
): MultiYearComparisonSummary {
  const calculationBasis = options?.calculationBasis ?? 'active';
  const selectedCategoryIds = options?.selectedCategoryIds;
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // Ensure years are sorted descending
  const sortedYears = Array.from(new Set(selectedYears)).sort((a, b) => b - a);
  const priorYears = sortedYears.filter((y) => y < focusYear);
  const immediatePriorYear = priorYears.length > 0 ? priorYears[0] : null;

  // Active months per year (computed from full year transactions so filtering categories keeps true monthly averages)
  const activeMonthsByYear = new Map<number, number>();
  for (const year of sortedYears) {
    if (calculationBasis === 'calendar') {
      activeMonthsByYear.set(year, 12);
      continue;
    }
    const txs = transactionsByYear.get(year) ?? [];
    const months = new Set<number>();
    for (let i = 0; i < txs.length; i += 1) {
      const m = Number(txs[i].date.slice(5, 7)) - 1;
      if (m >= 0 && m <= 11) months.add(m);
    }
    activeMonthsByYear.set(year, Math.max(1, months.size));
  }

  // Intermediate accumulator per year: categoryId -> { total, txCount }
  type YearCatAcc = { total: number; txCount: number };
  const yearDirect = new Map<number, Map<string, YearCatAcc>>();
  const yearUncatIncome = new Map<number, YearCatAcc>();
  const yearUncatExpense = new Map<number, YearCatAcc>();

  for (const year of sortedYears) {
    const catMapForYear = new Map<string, YearCatAcc>();
    yearDirect.set(year, catMapForYear);
    yearUncatIncome.set(year, { total: 0, txCount: 0 });
    yearUncatExpense.set(year, { total: 0, txCount: 0 });

    const txs = transactionsByYear.get(year) ?? [];
    for (let i = 0; i < txs.length; i += 1) {
      const tx = txs[i];
      if (!tx.categoryId) {
        if (selectedCategoryIds && !selectedCategoryIds.has(UNCATEGORIZED_FILTER_KEY)) {
          continue;
        }
        if (tx.amount >= 0) {
          const acc = yearUncatIncome.get(year)!;
          acc.total += tx.amount;
          acc.txCount += 1;
        } else {
          const acc = yearUncatExpense.get(year)!;
          acc.total += -tx.amount;
          acc.txCount += 1;
        }
        continue;
      }

      if (selectedCategoryIds && !selectedCategoryIds.has(tx.categoryId)) {
        continue;
      }

      const cat = categoryMap.get(tx.categoryId);
      if (!cat || cat.type === 'excluded') continue;

      let entry = catMapForYear.get(cat.id);
      if (!entry) {
        entry = { total: 0, txCount: 0 };
        catMapForYear.set(cat.id, entry);
      }
      entry.txCount += 1;
      if (cat.type === 'income') {
        entry.total += tx.amount;
      } else {
        entry.total += -tx.amount;
      }
    }
  }

  const buildRowsForFlow = (flow: 'income' | 'expense'): CategoryComparisonRow[] => {
    const childrenByParent = new Map<string, Category[]>();
    const parents: Category[] = [];

    for (const c of categories) {
      if (c.type !== flow) continue;
      if (!c.parentId) {
        parents.push(c);
      } else {
        if (selectedCategoryIds && !selectedCategoryIds.has(c.id)) continue;
        let list = childrenByParent.get(c.parentId);
        if (!list) {
          list = [];
          childrenByParent.set(c.parentId, list);
        }
        list.push(c);
      }
    }

    const byName = (a: Category, b: Category) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) ||
      a.name.localeCompare(b.name);
    parents.sort(byName);

    const rows: CategoryComparisonRow[] = [];

    for (const parent of parents) {
      const children = (childrenByParent.get(parent.id) ?? []).sort(byName);
      const isParentIncluded =
        !selectedCategoryIds ||
        selectedCategoryIds.has(parent.id) ||
        children.length > 0;
      if (!isParentIncluded) continue;

      // Child rows
      const childRows: CategoryComparisonRow[] = [];
      for (const child of children) {
        const byYear = new Map<number, CategoryYearStat>();
        let hasActivityAny = false;
        let hasActivityFocus = false;
        let maxAvg = 0;

        for (const year of sortedYears) {
          const direct = yearDirect.get(year)?.get(child.id);
          const total = direct?.total ?? 0;
          const txCount = direct?.txCount ?? 0;
          const activeMonths = activeMonthsByYear.get(year) ?? 1;
          const monthlyAvg = total / activeMonths;

          if (Math.abs(total) > 0.004) {
            hasActivityAny = true;
            if (year === focusYear) hasActivityFocus = true;
          }
          if (monthlyAvg > maxAvg) maxAvg = monthlyAvg;

          byYear.set(year, {
            year,
            total,
            monthlyAvg,
            activeMonths,
            txCount,
          });
        }

        const focusStat = byYear.get(focusYear);
        const focusAvg = focusStat?.monthlyAvg ?? 0;
        const prevStat = immediatePriorYear ? byYear.get(immediatePriorYear) : undefined;
        const prevAvg = prevStat ? prevStat.monthlyAvg : null;

        // Prior years average (all prior years selected)
        let priorSum = 0;
        let priorCount = 0;
        for (const py of priorYears) {
          const st = byYear.get(py);
          if (st) {
            priorSum += st.monthlyAvg;
            priorCount += 1;
          }
        }
        const priorYearsAvg = priorCount > 0 ? priorSum / priorCount : null;

        const diffVsPrev = prevAvg !== null ? focusAvg - prevAvg : null;
        const pctVsPrev =
          prevAvg !== null && prevAvg > 0.004
            ? ((focusAvg - prevAvg) / prevAvg) * 100
            : prevAvg !== null && prevAvg <= 0.004 && focusAvg > 0.004
            ? 100
            : prevAvg !== null && prevAvg <= 0.004 && focusAvg <= 0.004
            ? 0
            : null;

        const diffVsPrior = priorYearsAvg !== null ? focusAvg - priorYearsAvg : null;
        const pctVsPrior =
          priorYearsAvg !== null && priorYearsAvg > 0.004
            ? ((focusAvg - priorYearsAvg) / priorYearsAvg) * 100
            : priorYearsAvg !== null && priorYearsAvg <= 0.004 && focusAvg > 0.004
            ? 100
            : null;

        childRows.push({
          id: child.id,
          name: child.name,
          isParent: false,
          isChild: true,
          parentId: parent.id,
          flow,
          sortOrder: child.sortOrder,
          byYear,
          focusYearAvg: focusAvg,
          prevYearAvg: prevAvg,
          priorYearsAvg,
          diffVsPrevYear: diffVsPrev,
          percentChangeVsPrevYear: pctVsPrev,
          diffVsPriorYearsAvg: diffVsPrior,
          percentChangeVsPriorYearsAvg: pctVsPrior,
          hasActivityAnyYear: hasActivityAny,
          hasActivityFocusYear: hasActivityFocus,
          maxMonthlyAvg: maxAvg,
        });
      }

      // Aggregate for parent
      const parentByYear = new Map<number, CategoryYearStat>();
      let parentHasActivityAny = false;
      let parentHasActivityFocus = false;
      let parentMaxAvg = 0;

      for (const year of sortedYears) {
        const parentDirect = yearDirect.get(year)?.get(parent.id);
        let aggTotal = parentDirect?.total ?? 0;
        let aggTxCount = parentDirect?.txCount ?? 0;

        for (const childRow of childRows) {
          const cStat = childRow.byYear.get(year);
          if (cStat) {
            aggTotal += cStat.total;
            aggTxCount += cStat.txCount;
          }
        }

        const activeMonths = activeMonthsByYear.get(year) ?? 1;
        const monthlyAvg = aggTotal / activeMonths;

        if (Math.abs(aggTotal) > 0.004) {
          parentHasActivityAny = true;
          if (year === focusYear) parentHasActivityFocus = true;
        }
        if (monthlyAvg > parentMaxAvg) parentMaxAvg = monthlyAvg;

        parentByYear.set(year, {
          year,
          total: aggTotal,
          monthlyAvg,
          activeMonths,
          txCount: aggTxCount,
        });
      }

      const focusStat = parentByYear.get(focusYear);
      const focusAvg = focusStat?.monthlyAvg ?? 0;
      const prevStat = immediatePriorYear ? parentByYear.get(immediatePriorYear) : undefined;
      const prevAvg = prevStat ? prevStat.monthlyAvg : null;

      let priorSum = 0;
      let priorCount = 0;
      for (const py of priorYears) {
        const st = parentByYear.get(py);
        if (st) {
          priorSum += st.monthlyAvg;
          priorCount += 1;
        }
      }
      const priorYearsAvg = priorCount > 0 ? priorSum / priorCount : null;

      const diffVsPrev = prevAvg !== null ? focusAvg - prevAvg : null;
      const pctVsPrev =
        prevAvg !== null && prevAvg > 0.004
          ? ((focusAvg - prevAvg) / prevAvg) * 100
          : prevAvg !== null && prevAvg <= 0.004 && focusAvg > 0.004
          ? 100
          : prevAvg !== null && prevAvg <= 0.004 && focusAvg <= 0.004
          ? 0
          : null;

      const diffVsPrior = priorYearsAvg !== null ? focusAvg - priorYearsAvg : null;
      const pctVsPrior =
        priorYearsAvg !== null && priorYearsAvg > 0.004
          ? ((focusAvg - priorYearsAvg) / priorYearsAvg) * 100
          : priorYearsAvg !== null && priorYearsAvg <= 0.004 && focusAvg > 0.004
          ? 100
          : null;

      rows.push({
        id: parent.id,
        name: parent.name,
        isParent: childRows.length > 0,
        isChild: false,
        parentId: null,
        flow,
        sortOrder: parent.sortOrder,
        byYear: parentByYear,
        focusYearAvg: focusAvg,
        prevYearAvg: prevAvg,
        priorYearsAvg,
        diffVsPrevYear: diffVsPrev,
        percentChangeVsPrevYear: pctVsPrev,
        diffVsPriorYearsAvg: diffVsPrior,
        percentChangeVsPriorYearsAvg: pctVsPrior,
        hasActivityAnyYear: parentHasActivityAny,
        hasActivityFocusYear: parentHasActivityFocus,
        maxMonthlyAvg: parentMaxAvg,
      });

      for (let i = 0; i < childRows.length; i += 1) {
        rows.push(childRows[i]);
      }
    }

    // Uncategorized row if any activity
    const uncatAcc = flow === 'income' ? yearUncatIncome : yearUncatExpense;
    let anyUncat = false;
    let focusUncat = false;
    const uncatByYear = new Map<number, CategoryYearStat>();
    let uncatMaxAvg = 0;

    for (const year of sortedYears) {
      const acc = uncatAcc.get(year) ?? { total: 0, txCount: 0 };
      const activeMonths = activeMonthsByYear.get(year) ?? 1;
      const monthlyAvg = acc.total / activeMonths;
      if (Math.abs(acc.total) > 0.004 || acc.txCount > 0) {
        anyUncat = true;
        if (year === focusYear) focusUncat = true;
      }
      if (monthlyAvg > uncatMaxAvg) uncatMaxAvg = monthlyAvg;

      uncatByYear.set(year, {
        year,
        total: acc.total,
        monthlyAvg,
        activeMonths,
        txCount: acc.txCount,
      });
    }

    if (anyUncat) {
      const focusStat = uncatByYear.get(focusYear);
      const focusAvg = focusStat?.monthlyAvg ?? 0;
      const prevStat = immediatePriorYear ? uncatByYear.get(immediatePriorYear) : undefined;
      const prevAvg = prevStat ? prevStat.monthlyAvg : null;

      let priorSum = 0;
      let priorCount = 0;
      for (const py of priorYears) {
        const st = uncatByYear.get(py);
        if (st) {
          priorSum += st.monthlyAvg;
          priorCount += 1;
        }
      }
      const priorYearsAvg = priorCount > 0 ? priorSum / priorCount : null;
      const diffVsPrev = prevAvg !== null ? focusAvg - prevAvg : null;
      const pctVsPrev =
        prevAvg !== null && prevAvg > 0.004
          ? ((focusAvg - prevAvg) / prevAvg) * 100
          : null;

      rows.push({
        id: `uncategorized_${flow}`,
        name: flow === 'income' ? 'Uncategorized Income' : 'Uncategorized Expenses',
        isParent: false,
        isChild: false,
        isUncategorized: true,
        parentId: null,
        flow,
        sortOrder: 9999,
        byYear: uncatByYear,
        focusYearAvg: focusAvg,
        prevYearAvg: prevAvg,
        priorYearsAvg,
        diffVsPrevYear: diffVsPrev,
        percentChangeVsPrevYear: pctVsPrev,
        diffVsPriorYearsAvg: priorYearsAvg !== null ? focusAvg - priorYearsAvg : null,
        percentChangeVsPriorYearsAvg: null,
        hasActivityAnyYear: anyUncat,
        hasActivityFocusYear: focusUncat,
        maxMonthlyAvg: uncatMaxAvg,
      });
    }

    return rows;
  };

  const expenseRows = buildRowsForFlow('expense');
  const incomeRows = buildRowsForFlow('income');

  // Compute Year Totals and Monthly Averages
  const totalExpensesByYear = new Map<number, number>();
  const totalIncomeByYear = new Map<number, number>();
  const monthlyAvgExpensesByYear = new Map<number, number>();
  const monthlyAvgIncomeByYear = new Map<number, number>();
  const monthlyAvgNetByYear = new Map<number, number>();

  for (const year of sortedYears) {
    let expTotal = 0;
    for (const r of expenseRows) {
      if (!r.isChild) {
        expTotal += r.byYear.get(year)?.total ?? 0;
      }
    }
    let incTotal = 0;
    for (const r of incomeRows) {
      if (!r.isChild) {
        incTotal += r.byYear.get(year)?.total ?? 0;
      }
    }

    const activeMonths = activeMonthsByYear.get(year) ?? 1;
    const expMonthly = expTotal / activeMonths;
    const incMonthly = incTotal / activeMonths;

    totalExpensesByYear.set(year, expTotal);
    totalIncomeByYear.set(year, incTotal);
    monthlyAvgExpensesByYear.set(year, expMonthly);
    monthlyAvgIncomeByYear.set(year, incMonthly);
    monthlyAvgNetByYear.set(year, incMonthly - expMonthly);
  }

  const focusExpMonthly = monthlyAvgExpensesByYear.get(focusYear) ?? 0;
  const prevExpMonthly = immediatePriorYear ? monthlyAvgExpensesByYear.get(immediatePriorYear) ?? 0 : null;
  const expDiff = prevExpMonthly !== null ? focusExpMonthly - prevExpMonthly : null;
  const expPct =
    prevExpMonthly !== null && prevExpMonthly > 0.004
      ? ((focusExpMonthly - prevExpMonthly) / prevExpMonthly) * 100
      : null;

  const focusIncMonthly = monthlyAvgIncomeByYear.get(focusYear) ?? 0;
  const prevIncMonthly = immediatePriorYear ? monthlyAvgIncomeByYear.get(immediatePriorYear) ?? 0 : null;
  const incDiff = prevIncMonthly !== null ? focusIncMonthly - prevIncMonthly : null;
  const incPct =
    prevIncMonthly !== null && prevIncMonthly > 0.004
      ? ((focusIncMonthly - prevIncMonthly) / prevIncMonthly) * 100
      : null;

  const focusNetMonthly = monthlyAvgNetByYear.get(focusYear) ?? 0;
  const prevNetMonthly = immediatePriorYear ? monthlyAvgNetByYear.get(immediatePriorYear) ?? 0 : null;
  const netDiff = prevNetMonthly !== null ? focusNetMonthly - prevNetMonthly : null;

  // Top expense increases and decreases vs immediate prior year (top-level only)
  const topLevelExpensesWithPrior = expenseRows.filter(
    (r: CategoryComparisonRow) => !r.isChild && r.diffVsPrevYear !== null && r.hasActivityAnyYear
  );

  const topExpenseIncreases = [...topLevelExpensesWithPrior]
    .filter((r) => (r.diffVsPrevYear ?? 0) > 1)
    .sort((a, b) => (b.diffVsPrevYear ?? 0) - (a.diffVsPrevYear ?? 0))
    .slice(0, 5);

  const topExpenseDecreases = [...topLevelExpensesWithPrior]
    .filter((r) => (r.diffVsPrevYear ?? 0) < -1)
    .sort((a, b) => (a.diffVsPrevYear ?? 0) - (b.diffVsPrevYear ?? 0))
    .slice(0, 5);

  return {
    focusYear,
    immediatePriorYear,
    comparedYears: sortedYears,
    expenseRows,
    incomeRows,
    totalExpensesByYear,
    totalIncomeByYear,
    monthlyAvgExpensesByYear,
    monthlyAvgIncomeByYear,
    monthlyAvgNetByYear,
    activeMonthsByYear,
    focusExpenseMonthlyAvg: focusExpMonthly,
    prevExpenseMonthlyAvg: prevExpMonthly,
    expenseMonthlyDiff: expDiff,
    expenseMonthlyPercent: expPct,
    focusIncomeMonthlyAvg: focusIncMonthly,
    prevIncomeMonthlyAvg: prevIncMonthly,
    incomeMonthlyDiff: incDiff,
    incomeMonthlyPercent: incPct,
    focusNetMonthlyAvg: focusNetMonthly,
    prevNetMonthlyAvg: prevNetMonthly,
    netMonthlyDiff: netDiff,
    topExpenseIncreases,
    topExpenseDecreases,
  };
}
