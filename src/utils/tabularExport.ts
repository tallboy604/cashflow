import { downloadBlobFile } from './download';

export function escapeDelimitedCell(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\t')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function serializeDelimitedRows(
  rows: Array<Array<string | number>>,
  delimiter: ',' | '\t'
): string {
  return rows
    .map((row) => row.map((cell) => escapeDelimitedCell(cell)).join(delimiter))
    .join('\n');
}

export function downloadCsvRows(
  rows: Array<Array<string | number>>,
  filename: string
): void {
  const csv = serializeDelimitedRows(rows, ',');
  downloadBlobFile(csv, filename, 'text/csv;charset=utf-8;');
}
