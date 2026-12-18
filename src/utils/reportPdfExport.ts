import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Transaction } from '../types/finance';
import { formatCurrency, FULL_MONTH_NAMES, MONTH_NAMES } from './defaults';
import { MatrixRow } from './cashflowMatrix';
import { CategoryComparisonRow, MultiYearComparisonSummary } from './categoryComparison';

type TableCell =
  | string
  | {
      content: string;
      rowSpan?: number;
      colSpan?: number;
      styles?: Record<string, unknown>;
    };

interface OverviewPdfData {
  year: number;
  currency: string;
  totalIncome: number;
  totalExpenses: number;
  netCashflow: number;
  activeMonthCount: number;
  selectedMonths: Set<number>;
  selectedCategoryIds: Set<string>;
  totalCategoryCount: number;
  selectedCategoryNames: string[];
  incomeMonthTotals: number[];
  expenseMonthTotals: number[];
  netMonthTotals: number[];
  topIncomeCategories: Array<{ name: string; total: number }>;
  topExpenseCategories: Array<{ name: string; total: number }>;
  largestIncomeTxs: Transaction[];
  largestExpenseTxs: Transaction[];
  minAmount: number;
  includeExcludedLarge: boolean;
  categoryNameMap: Map<string, string>;
}

interface CashflowMatrixPdfData {
  year: number;
  currency: string;
  displayedIncomeRows: MatrixRow[];
  displayedExpenseRows: MatrixRow[];
  incomeMonthTotals: number[];
  expenseMonthTotals: number[];
  netMonthTotals: number[];
  totalIncome: number;
  totalExpenses: number;
  netCashflow: number;
  activeMonthCount: number;
  hideInactive: boolean;
  collapsedSubcategoryCount: number;
}

interface AccountMatrixPdfRow {
  account: string;
  months: number[];
  monthCredits: number[];
  monthDebits: number[];
  monthCounts: number[];
  yearTotal: number;
  txCount: number;
  inflows: number;
  outflows: number;
}

interface AccountSummaryPdfData {
  year: number;
  currency: string;
  accountRows: AccountMatrixPdfRow[];
  monthTotals: number[];
  monthCredits: number[];
  monthDebits: number[];
  monthCounts: number[];
  grandTotal: number;
  totalInflows: number;
  totalOutflows: number;
  totalTxCount: number;
  hideInactive: boolean;
  searchQuery: string;
}

interface YoYComparisonPdfData {
  focusYear: number;
  currency: string;
  summary: MultiYearComparisonSummary;
  activeComparedYears: number[];
  immediatePrior: number | null;
  flowFilter: 'expense' | 'income' | 'all';
  calcBasis: 'active' | 'calendar';
  displayedExpenseRows: CategoryComparisonRow[];
  displayedIncomeRows: CategoryComparisonRow[];
  selectedCategoryCount: number;
  totalCategoryCount: number;
  searchQuery: string;
  showInactive: boolean;
}

function getFilterBoxBottomY(filterLines: string[]): number {
  if (filterLines.length === 0) return 36;
  const boxTop = 31;
  const boxHeight = 6 + filterLines.length * 4.5;
  return boxTop + boxHeight + 4;
}

function addPdfHeaderAndFooter(
  doc: jsPDF,
  title: string,
  subtitle: string,
  filterLines: string[]
) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);

    // Running Header (Page 2+)
    if (i > 1) {
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(`Meridian Cashflow — ${title}`, 14, 9);
      doc.setDrawColor(226, 232, 240);
      doc.line(14, 11, pageWidth - 14, 11);
    }

    // Running Footer (All pages)
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    const dateStr = new Date().toLocaleDateString('en-CA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    doc.text(`Generated on ${dateStr} · Meridian Cashflow`, 14, pageHeight - 8);
    const pageLabel = `Page ${i} of ${pageCount}`;
    const pageLabelWidth = doc.getTextWidth(pageLabel);
    doc.text(pageLabel, pageWidth - 14 - pageLabelWidth, pageHeight - 8);
  }

  // Cover / Page 1 Title and Filter Meta Header
  doc.setPage(1);
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text('Meridian Cashflow', 14, 16);

  doc.setFontSize(12);
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.text(title, 14, 23);

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, 14, 29);

  // Filters callout box
  if (filterLines.length > 0) {
    const y = 35;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    const boxHeight = 6 + filterLines.length * 4.5;
    doc.roundedRect(14, y - 4, pageWidth - 28, boxHeight, 2, 2, 'FD');

    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('APPLIED FILTERS:', 18, y + 0.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    let lineY = y;
    const maxLineWidth = pageWidth - 68;
    for (let f = 0; f < filterLines.length; f += 1) {
      const xPos = f === 0 ? 50 : 18;
      const lineMaxW = f === 0 ? maxLineWidth : pageWidth - 36;
      const clipped = doc.splitTextToSize(filterLines[f], lineMaxW)[0] ?? filterLines[f];
      doc.text(clipped, xPos, lineY + 0.5);
      lineY += 4.5;
    }
  }
}

export function exportOverviewPdf(data: OverviewPdfData) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const fmt = (v: number, showPlus = false) =>
    formatCurrency(v, data.currency, { wholeDollars: true, showPlus });

  const isAllMonths = data.selectedMonths.size === 12;
  const monthFilterLabel = isAllMonths
    ? 'All 12 Months'
    : data.selectedMonths.size === 0
    ? 'None selected'
    : Array.from(data.selectedMonths)
        .sort((a, b) => a - b)
        .map((m) => MONTH_NAMES[m])
        .join(', ');

  const isAllCats = data.selectedCategoryIds.size >= data.totalCategoryCount;
  let catFilterLabel = 'All Categories';
  if (!isAllCats) {
    if (data.selectedCategoryNames.length === 0) {
      catFilterLabel = 'None selected';
    } else if (data.selectedCategoryNames.length <= 4) {
      catFilterLabel = data.selectedCategoryNames.join(', ');
    } else {
      catFilterLabel = `${data.selectedCategoryNames.slice(0, 3).join(', ')} (+${
        data.selectedCategoryNames.length - 3
      } more)`;
    }
  }

  const filterLines = [
    `Period: ${data.year} (${monthFilterLabel})`,
    `Categories: ${catFilterLabel}`,
    `Largest transactions: > $${data.minAmount.toLocaleString()}${
      data.includeExcludedLarge ? ' · Including excluded' : ''
    }`,
  ];

  const startY = getFilterBoxBottomY(filterLines);

  // 1. KPI Summary Cards Table
  autoTable(doc, {
    startY,
    head: [['Total Income', 'Total Expenses', 'Combined Net Cashflow']],
    body: [
      [
        fmt(data.totalIncome),
        fmt(data.totalExpenses),
        fmt(data.netCashflow, true),
      ],
      [
        `${fmt(data.totalIncome / Math.max(1, data.activeMonthCount))} / mo avg`,
        `${fmt(data.totalExpenses / Math.max(1, data.activeMonthCount))} / mo avg`,
        `${fmt(data.netCashflow / Math.max(1, data.activeMonthCount), true)} / mo avg`,
      ],
    ],
    theme: 'plain',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [71, 85, 105],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'center',
    },
    bodyStyles: {
      fontSize: 11,
      halign: 'center',
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fontSize: 8,
      fontStyle: 'normal',
      textColor: [100, 116, 139],
    },
    margin: { top: 16, left: 14, right: 14, bottom: 16 },
  });

  const afterKpiY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // 2. Monthly Summary Table
  const monthlyRows: string[][] = [];
  for (let m = 0; m < 12; m += 1) {
    if (data.selectedMonths.has(m)) {
      monthlyRows.push([
        FULL_MONTH_NAMES[m],
        fmt(data.incomeMonthTotals[m] ?? 0),
        fmt(data.expenseMonthTotals[m] ?? 0),
        fmt(data.netMonthTotals[m] ?? 0, true),
      ]);
    }
  }
  monthlyRows.push([
    'Period Total',
    fmt(data.totalIncome),
    fmt(data.totalExpenses),
    fmt(data.netCashflow, true),
  ]);

  autoTable(doc, {
    startY: afterKpiY,
    head: [['Month', 'Income', 'Expenses', 'Net Cashflow']],
    body: monthlyRows,
    theme: 'striped',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: 8,
    },
    columnStyles: {
      0: { cellWidth: 52 },
      1: { halign: 'right', cellWidth: 42 },
      2: { halign: 'right', cellWidth: 42 },
      3: { halign: 'right', cellWidth: 46, fontStyle: 'bold' },
    },
    margin: { top: 16, left: 14, right: 14, bottom: 16 },
  });

  // 3. Top Categories Breakdown (Two columns: Income and Expenses)
  const afterMonthlyY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  const topCatsBody: string[][] = [];
  const maxRows = Math.max(data.topIncomeCategories.length, data.topExpenseCategories.length, 1);
  for (let i = 0; i < Math.min(maxRows, 10); i += 1) {
    const inc = data.topIncomeCategories[i];
    const exp = data.topExpenseCategories[i];
    topCatsBody.push([
      inc ? inc.name : '—',
      inc ? fmt(inc.total) : '',
      exp ? exp.name : '—',
      exp ? fmt(exp.total) : '',
    ]);
  }

  autoTable(doc, {
    startY: afterMonthlyY,
    head: [['Top Income Category', 'Amount', 'Top Expense Category', 'Amount']],
    body: topCatsBody,
    theme: 'grid',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [30, 41, 59],
      fontSize: 8,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: 7.5,
    },
    columnStyles: {
      0: { cellWidth: 61 },
      1: { halign: 'right', cellWidth: 30 },
      2: { cellWidth: 61 },
      3: { halign: 'right', cellWidth: 30 },
    },
    margin: { top: 16, left: 14, right: 14, bottom: 16 },
  });

  // 4. Largest Transactions
  const afterTopCatsY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  const allLargest = [
    ...data.largestIncomeTxs.map((t) => ({ ...t, flow: 'Income' })),
    ...data.largestExpenseTxs.map((t) => ({ ...t, flow: 'Expense' })),
  ].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));

  if (allLargest.length > 0) {
    const txRows = allLargest.map((t) => [
      t.date,
      t.flow,
      t.description,
      data.categoryNameMap.get(t.categoryId ?? '') ?? 'Uncategorized',
      t.notes || '—',
      fmt(Math.abs(t.amount)),
    ]);

    autoTable(doc, {
      startY: afterTopCatsY,
      head: [['Date', 'Type', 'Description', 'Category', 'Notes', 'Amount']],
      body: txRows,
      theme: 'striped',
      headStyles: {
        fillColor: [71, 85, 105],
        textColor: [255, 255, 255],
        fontSize: 8,
        fontStyle: 'bold',
      },
      bodyStyles: {
        fontSize: 7.5,
      },
      columnStyles: {
        0: { cellWidth: 22 },
        1: { cellWidth: 18 },
        2: { cellWidth: 50 },
        3: { cellWidth: 35 },
        4: { cellWidth: 35 },
        5: { halign: 'right', cellWidth: 22, fontStyle: 'bold' },
      },
      margin: { top: 16, left: 14, right: 14, bottom: 16 },
    });
  }

  addPdfHeaderAndFooter(
    doc,
    `Overview Report (${data.year})`,
    'Summary KPIs, monthly cashflow, and largest transactions',
    filterLines
  );

  doc.save(`meridian-overview-${data.year}.pdf`);
}

export function exportCashflowByCategoryPdf(data: CashflowMatrixPdfData) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const fmt = (v: number, showPlus = false) =>
    formatCurrency(v, data.currency, { wholeDollars: true, showPlus });

  const divisor = Math.max(1, data.activeMonthCount);
  const filterLines = [
    `Year: ${data.year} · Inactive Categories: ${data.hideInactive ? 'Hidden' : 'Visible'} · Avg Divisor: ${divisor} active month${divisor === 1 ? '' : 's'}${
      data.collapsedSubcategoryCount > 0
        ? ` · ${data.collapsedSubcategoryCount} sub-categories collapsed`
        : ''
    }`,
  ];

  const tableHead = [
    ['Category', ...MONTH_NAMES, 'Mo Avg', 'Total'],
  ];

  const tableBody: TableCell[][] = [];

  // Income Header
  tableBody.push([
    {
      content: `INCOME (${data.displayedIncomeRows.length} categories)`,
      colSpan: 15,
      styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [15, 23, 42] },
    },
  ]);

  for (const r of data.displayedIncomeRows) {
    const indent = r.isChild ? '    ' : '';
    tableBody.push([
      {
        content: `${indent}${r.name}`,
        styles: { fontStyle: r.isChild ? 'normal' : 'bold' },
      },
      ...r.months.map((m) => (Math.abs(m) > 0.004 ? fmt(m) : '—')),
      Math.abs(r.yearTotal) > 0.004 ? fmt(r.yearTotal / divisor) : '—',
      Math.abs(r.yearTotal) > 0.004 ? fmt(r.yearTotal) : '—',
    ]);
  }

  // Income Totals Row
  tableBody.push([
    { content: 'Total Income', styles: { fontStyle: 'bold', fillColor: [236, 253, 245] } },
    ...data.incomeMonthTotals.map((m) => ({
      content: Math.abs(m) > 0.004 ? fmt(m) : '—',
      styles: { fontStyle: 'bold', fillColor: [236, 253, 245] },
    })),
    { content: fmt(data.totalIncome / divisor), styles: { fontStyle: 'bold', fillColor: [236, 253, 245] } },
    { content: fmt(data.totalIncome), styles: { fontStyle: 'bold', fillColor: [236, 253, 245] } },
  ]);

  // Expenses Header
  tableBody.push([
    {
      content: `EXPENSES (${data.displayedExpenseRows.length} categories)`,
      colSpan: 15,
      styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [15, 23, 42] },
    },
  ]);

  for (const r of data.displayedExpenseRows) {
    const indent = r.isChild ? '    ' : '';
    tableBody.push([
      {
        content: `${indent}${r.name}`,
        styles: { fontStyle: r.isChild ? 'normal' : 'bold' },
      },
      ...r.months.map((m) => (Math.abs(m) > 0.004 ? fmt(m) : '—')),
      Math.abs(r.yearTotal) > 0.004 ? fmt(r.yearTotal / divisor) : '—',
      Math.abs(r.yearTotal) > 0.004 ? fmt(r.yearTotal) : '—',
    ]);
  }

  // Expense Totals Row
  tableBody.push([
    { content: 'Total Expenses', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
    ...data.expenseMonthTotals.map((m) => ({
      content: Math.abs(m) > 0.004 ? fmt(m) : '—',
      styles: { fontStyle: 'bold', fillColor: [248, 250, 252] },
    })),
    { content: fmt(data.totalExpenses / divisor), styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
    { content: fmt(data.totalExpenses), styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
  ]);

  // Net Monthly Cashflow Row
  tableBody.push([
    { content: 'Net Monthly Cashflow', styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
    ...data.netMonthTotals.map((m) => ({
      content: Math.abs(m) > 0.004 ? fmt(m, true) : '—',
      styles: { fontStyle: 'bold', fillColor: [239, 246, 255] },
    })),
    { content: fmt(data.netCashflow / divisor, true), styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
    { content: fmt(data.netCashflow, true), styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
  ]);

  autoTable(doc, {
    startY: getFilterBoxBottomY(filterLines),
    head: tableHead,
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'center',
    },
    bodyStyles: {
      fontSize: 7,
    },
    columnStyles: {
      0: { cellWidth: 45, halign: 'left' },
      1: { cellWidth: 15.5, halign: 'right' },
      2: { cellWidth: 15.5, halign: 'right' },
      3: { cellWidth: 15.5, halign: 'right' },
      4: { cellWidth: 15.5, halign: 'right' },
      5: { cellWidth: 15.5, halign: 'right' },
      6: { cellWidth: 15.5, halign: 'right' },
      7: { cellWidth: 15.5, halign: 'right' },
      8: { cellWidth: 15.5, halign: 'right' },
      9: { cellWidth: 15.5, halign: 'right' },
      10: { cellWidth: 15.5, halign: 'right' },
      11: { cellWidth: 15.5, halign: 'right' },
      12: { cellWidth: 15.5, halign: 'right' },
      13: { cellWidth: 18, halign: 'right' },
      14: { cellWidth: 20, halign: 'right', fontStyle: 'bold' },
    },
    margin: { top: 16, left: 14, right: 14, bottom: 16 },
  });

  addPdfHeaderAndFooter(
    doc,
    `Cashflow by Category (${data.year})`,
    'Full 12-month category cashflow matrix with monthly averages and totals',
    filterLines
  );

  doc.save(`meridian-cashflow-by-category-${data.year}.pdf`);
}

export function exportCashflowByAccountPdf(data: AccountSummaryPdfData) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const fmt = (v: number, showPlus = false) =>
    formatCurrency(v, data.currency, { wholeDollars: true, showPlus });

  const trimmedSearch = data.searchQuery.trim();
  const filterLines = [
    `Year: ${data.year} · Inactive Accounts: ${data.hideInactive ? 'Hidden' : 'Visible'} · Showing ${data.accountRows.length} account${data.accountRows.length === 1 ? '' : 's'}`,
    trimmedSearch ? `Account search filter: "${trimmedSearch}"` : '',
  ].filter(Boolean);

  const tableHead = [
    ['Account', 'Metric', ...MONTH_NAMES, 'Total'],
  ];

  const tableBody: TableCell[][] = [];

  for (const r of data.accountRows) {
    tableBody.push([
      { content: r.account, rowSpan: 4, styles: { fontStyle: 'bold', valign: 'middle' } },
      { content: 'Cr', styles: { textColor: [4, 120, 87] } },
      ...r.monthCredits.map((c) => (c > 0.004 ? fmt(c) : '—')),
      fmt(r.inflows),
    ]);
    tableBody.push([
      { content: 'Dr', styles: { textColor: [225, 29, 72] } },
      ...r.monthDebits.map((d) => (d > 0.004 ? fmt(d) : '—')),
      fmt(r.outflows),
    ]);
    tableBody.push([
      { content: 'Net', styles: { fontStyle: 'bold' } },
      ...r.months.map((m, idx) => (r.monthCounts[idx] > 0 ? fmt(m, true) : '—')),
      { content: fmt(r.yearTotal, true), styles: { fontStyle: 'bold' } },
    ]);
    tableBody.push([
      { content: 'Tx', styles: { textColor: [100, 116, 139] } },
      ...r.monthCounts.map((cnt) => (cnt > 0 ? String(cnt) : '—')),
      String(r.txCount),
    ]);
  }

  // Summary row (Filtered Accounts when search filter is active, otherwise All Accounts)
  const summaryLabel = trimmedSearch ? 'Filtered Accounts' : 'All Accounts';
  const sumMonthCredits = trimmedSearch
    ? Array.from({ length: 12 }, (_, m) =>
        data.accountRows.reduce((s, r) => s + r.monthCredits[m], 0)
      )
    : data.monthCredits;
  const sumMonthDebits = trimmedSearch
    ? Array.from({ length: 12 }, (_, m) =>
        data.accountRows.reduce((s, r) => s + r.monthDebits[m], 0)
      )
    : data.monthDebits;
  const sumMonthTotals = trimmedSearch
    ? Array.from({ length: 12 }, (_, m) =>
        data.accountRows.reduce((s, r) => s + r.months[m], 0)
      )
    : data.monthTotals;
  const sumMonthCounts = trimmedSearch
    ? Array.from({ length: 12 }, (_, m) =>
        data.accountRows.reduce((s, r) => s + r.monthCounts[m], 0)
      )
    : data.monthCounts;
  const sumInflows = trimmedSearch
    ? data.accountRows.reduce((s, r) => s + r.inflows, 0)
    : data.totalInflows;
  const sumOutflows = trimmedSearch
    ? data.accountRows.reduce((s, r) => s + r.outflows, 0)
    : data.totalOutflows;
  const sumNet = trimmedSearch
    ? data.accountRows.reduce((s, r) => s + r.yearTotal, 0)
    : data.grandTotal;
  const sumTxCount = trimmedSearch
    ? data.accountRows.reduce((s, r) => s + r.txCount, 0)
    : data.totalTxCount;

  tableBody.push([
    { content: summaryLabel, rowSpan: 4, styles: { fontStyle: 'bold', fillColor: [239, 246, 255], valign: 'middle' } },
    { content: 'Cr', styles: { textColor: [4, 120, 87], fillColor: [239, 246, 255], fontStyle: 'bold' } },
    ...sumMonthCredits.map((c) => ({ content: c > 0.004 ? fmt(c) : '—', styles: { fillColor: [239, 246, 255] } })),
    { content: fmt(sumInflows), styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
  ]);
  tableBody.push([
    { content: 'Dr', styles: { textColor: [225, 29, 72], fillColor: [239, 246, 255], fontStyle: 'bold' } },
    ...sumMonthDebits.map((d) => ({ content: d > 0.004 ? fmt(d) : '—', styles: { fillColor: [239, 246, 255] } })),
    { content: fmt(sumOutflows), styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
  ]);
  tableBody.push([
    { content: 'Net', styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
    ...sumMonthTotals.map((m, idx) => ({
      content: sumMonthCounts[idx] > 0 ? fmt(m, true) : '—',
      styles: { fontStyle: 'bold', fillColor: [239, 246, 255] },
    })),
    { content: fmt(sumNet, true), styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
  ]);
  tableBody.push([
    { content: 'Tx', styles: { textColor: [100, 116, 139], fillColor: [239, 246, 255] } },
    ...sumMonthCounts.map((cnt) => ({ content: cnt > 0 ? String(cnt) : '—', styles: { fillColor: [239, 246, 255] } })),
    { content: String(sumTxCount), styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
  ]);

  autoTable(doc, {
    startY: getFilterBoxBottomY(filterLines),
    head: tableHead,
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'center',
    },
    bodyStyles: {
      fontSize: 6.8,
    },
    columnStyles: {
      0: { cellWidth: 42, halign: 'left' },
      1: { cellWidth: 15, halign: 'center' },
      2: { cellWidth: 16, halign: 'right' },
      3: { cellWidth: 16, halign: 'right' },
      4: { cellWidth: 16, halign: 'right' },
      5: { cellWidth: 16, halign: 'right' },
      6: { cellWidth: 16, halign: 'right' },
      7: { cellWidth: 16, halign: 'right' },
      8: { cellWidth: 16, halign: 'right' },
      9: { cellWidth: 16, halign: 'right' },
      10: { cellWidth: 16, halign: 'right' },
      11: { cellWidth: 16, halign: 'right' },
      12: { cellWidth: 16, halign: 'right' },
      13: { cellWidth: 16, halign: 'right' },
      14: { cellWidth: 20, halign: 'right', fontStyle: 'bold' },
    },
    margin: { top: 16, left: 14, right: 14, bottom: 16 },
  });

  addPdfHeaderAndFooter(
    doc,
    `Cashflow by Account (${data.year})`,
    'Monthly account credits, debits, net activity, and transaction counts',
    filterLines
  );

  doc.save(`meridian-cashflow-by-account-${data.year}.pdf`);
}

export function exportYoYComparisonPdf(data: YoYComparisonPdfData) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const fmt = (v: number, showPlus = false) =>
    formatCurrency(v, data.currency, { wholeDollars: true, showPlus });

  const validPriors = data.activeComparedYears.filter((y) => y !== data.focusYear);
  const filterLines = [
    `Focus Year: ${data.focusYear} · Compared with: ${validPriors.length > 0 ? validPriors.join(', ') : 'None'}`,
    `Flow: ${data.flowFilter.toUpperCase()} · Basis: ${data.calcBasis === 'active' ? 'Active Months' : '12 Calendar Months'} · Inactive: ${data.showInactive ? 'Shown' : 'Hidden'}`,
    `Categories: ${data.selectedCategoryCount} of ${data.totalCategoryCount} selected${data.searchQuery.trim() ? ` · Search: "${data.searchQuery.trim()}"` : ''}`,
  ];

  const priorCols = validPriors.map((y) => `${y} Avg/mo`);
  const tableHead = [
    [
      'Category',
      `${data.focusYear} Avg/mo`,
      ...priorCols,
      ...(data.activeComparedYears.length > 2 ? ['Prior Yrs Avg'] : []),
      ...(data.immediatePrior !== null ? ['Monthly Diff', '% Change'] : []),
    ],
  ];

  const tableBody: TableCell[][] = [];

  const addSection = (
    title: string,
    rows: CategoryComparisonRow[],
    totalAvg: number
  ) => {
    tableBody.push([
      {
        content: `${title} (${rows.length} categories)`,
        colSpan: tableHead[0].length,
        styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [15, 23, 42] },
      },
    ]);

    for (const r of rows) {
      const indent = r.isChild ? '    ' : '';
      const focusStat = r.byYear.get(data.focusYear);
      const rowCols: TableCell[] = [
        {
          content: `${indent}${r.name}`,
          styles: { fontStyle: r.isChild ? 'normal' : 'bold' },
        },
        fmt(focusStat?.monthlyAvg ?? 0),
      ];

      for (const y of validPriors) {
        const pStat = r.byYear.get(y);
        rowCols.push(pStat && pStat.monthlyAvg > 0 ? fmt(pStat.monthlyAvg) : '—');
      }

      if (data.activeComparedYears.length > 2) {
        rowCols.push(r.priorYearsAvg !== null ? fmt(r.priorYearsAvg) : '—');
      }

      if (data.immediatePrior !== null) {
        rowCols.push(r.diffVsPrevYear !== null ? fmt(r.diffVsPrevYear, true) : '—');
        rowCols.push(
          r.percentChangeVsPrevYear !== null
            ? `${r.percentChangeVsPrevYear >= 0 ? '+' : ''}${r.percentChangeVsPrevYear.toFixed(1)}%`
            : '—'
        );
      }

      tableBody.push(rowCols);
    }

    // Section total
    const totalCols: TableCell[] = [
      { content: `Total Monthly ${title}`, styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
      { content: fmt(totalAvg), styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
    ];
    for (const y of validPriors) {
      const statAvg =
        title === 'Expenses'
          ? data.summary.monthlyAvgExpensesByYear.get(y) ?? 0
          : data.summary.monthlyAvgIncomeByYear.get(y) ?? 0;
      totalCols.push({ content: fmt(statAvg), styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } });
    }
    if (data.activeComparedYears.length > 2) {
      totalCols.push({ content: '—', styles: { fillColor: [248, 250, 252] } });
    }
    if (data.immediatePrior !== null) {
      const diff =
        title === 'Expenses' ? data.summary.expenseMonthlyDiff : data.summary.incomeMonthlyDiff;
      const pct =
        title === 'Expenses' ? data.summary.expenseMonthlyPercent : data.summary.incomeMonthlyPercent;
      totalCols.push({
        content: diff !== null ? fmt(diff, true) : '—',
        styles: { fontStyle: 'bold', fillColor: [248, 250, 252] },
      });
      totalCols.push({
        content: pct !== null ? `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%` : '—',
        styles: { fontStyle: 'bold', fillColor: [248, 250, 252] },
      });
    }
    tableBody.push(totalCols);
  };

  if (data.flowFilter === 'expense' || data.flowFilter === 'all') {
    addSection('Expenses', data.displayedExpenseRows, data.summary.focusExpenseMonthlyAvg);
  }
  if (data.flowFilter === 'income' || data.flowFilter === 'all') {
    addSection('Income', data.displayedIncomeRows, data.summary.focusIncomeMonthlyAvg);
  }

  // Net Row
  const netCols: TableCell[] = [
    { content: 'Net Monthly Cashflow', styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
    { content: fmt(data.summary.focusNetMonthlyAvg, true), styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
  ];
  for (const y of validPriors) {
    const netAvg = data.summary.monthlyAvgNetByYear.get(y) ?? 0;
    netCols.push({ content: fmt(netAvg, true), styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } });
  }
  if (data.activeComparedYears.length > 2) {
    netCols.push({ content: '—', styles: { fillColor: [239, 246, 255] } });
  }
  if (data.immediatePrior !== null) {
    netCols.push({
      content: data.summary.netMonthlyDiff !== null ? fmt(data.summary.netMonthlyDiff, true) : '—',
      styles: { fontStyle: 'bold', fillColor: [239, 246, 255] },
    });
    netCols.push({ content: '—', styles: { fillColor: [239, 246, 255] } });
  }
  tableBody.push(netCols);

  const totalColsCount = tableHead[0].length;
  const catColWidth = 58;
  const numericColWidth = Math.min(34, Math.floor((269 - catColWidth) / Math.max(1, totalColsCount - 1)));
  const dynamicColumnStyles: Record<number, { cellWidth: number; halign: 'left' | 'right' }> = {
    0: { cellWidth: catColWidth, halign: 'left' },
  };
  for (let c = 1; c < totalColsCount; c += 1) {
    dynamicColumnStyles[c] = { cellWidth: numericColWidth, halign: 'right' };
  }

  autoTable(doc, {
    startY: getFilterBoxBottomY(filterLines),
    head: tableHead,
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'center',
    },
    bodyStyles: {
      fontSize: 7,
    },
    columnStyles: dynamicColumnStyles,
    margin: { top: 16, left: 14, right: 14, bottom: 16 },
  });

  addPdfHeaderAndFooter(
    doc,
    `YoY Comparison (${data.focusYear})`,
    'Year-over-year category monthly averages, trends, and net differences',
    filterLines
  );

  doc.save(`meridian-yoy-comparison-${data.focusYear}.pdf`);
}
