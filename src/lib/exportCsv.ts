import { buildMonthlyBillItems, FREQUENCY_LABELS } from './billing';
import { formatDateTime, formatMonthLabel } from './format';
import type { Bill, Category, Payment, QuickExpense } from '../types';

function escapeCsvCell(value: string | number | null | undefined): string {
  let str = String(value ?? '');
  // Mitigação de CSV Formula Injection (CWE-1236) ao abrir no Excel/LibreOffice
  const isPureNumeric = /^-?\d+([.,]\d+)?$/.test(str.trim());
  if (!isPureNumeric && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatPtDecimal(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

function downloadCsvFile(filename: string, rows: string[][]): void {
  // UTF-8 BOM + separador ';' para abrir em colunas perfeitas no Excel em Portugal (PT-PT)
  const content =
    '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(';')).join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const CSV_HEADER = [
  'Mês',
  'Tipo',
  'Descrição',
  'Categoria',
  'Recorrência',
  'Débito Direto',
  'Estado',
  'Valor Previsto (€)',
  'Valor Pago (€)',
  'Data',
  'Comprovativo',
  'IBAN / Referência',
  'Notas',
];

function buildRowsForMonth(
  monthKey: string,
  bills: Bill[],
  payments: Payment[],
  categories: Category[],
  quickExpenses: QuickExpense[] = []
): string[][] {
  const items = buildMonthlyBillItems(bills, payments, categories, monthKey);
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const label = formatMonthLabel(monthKey);

  const billRows = items.map((item) => {
    const { bill, payment, category, isPaid } = item;
    return [
      label,
      'Conta',
      bill.name,
      category?.name ?? 'Sem categoria',
      FREQUENCY_LABELS[bill.frequency],
      bill.isDirectDebit ? 'Sim' : 'Não',
      isPaid ? 'Paga' : 'Pendente',
      formatPtDecimal(bill.amount),
      isPaid && payment ? formatPtDecimal(payment.amountPaid) : '',
      isPaid && payment?.paidAt ? formatDateTime(payment.paidAt) : '',
      payment?.receipt ? payment.receipt.fileName : '',
      bill.paymentReference ?? '',
      payment?.notes || bill.notes || '',
    ];
  });

  const quickRows = quickExpenses.map((exp) => [
    label,
    'Gasto Rápido',
    exp.name,
    (exp.categoryId && catMap.get(exp.categoryId)) || 'Gasto Rápido',
    'Pontual',
    'Não',
    'Pago',
    formatPtDecimal(exp.amount),
    formatPtDecimal(exp.amount),
    formatDateTime(exp.spentAt),
    '',
    '',
    exp.notes || '',
  ]);

  return [...billRows, ...quickRows];
}

export function exportMonthToCsv(
  monthKey: string,
  bills: Bill[],
  payments: Payment[],
  categories: Category[],
  quickExpenses: QuickExpense[] = []
): number {
  const dataRows = buildRowsForMonth(monthKey, bills, payments, categories, quickExpenses);
  downloadCsvFile(`radar-contas_${monthKey}.csv`, [CSV_HEADER, ...dataRows]);
  return dataRows.length;
}

export function exportYearToCsv(
  year: number,
  bills: Bill[],
  yearPayments: Payment[],
  categories: Category[],
  yearQuickExpenses: QuickExpense[] = []
): number {
  const byMonth = new Map<string, Payment[]>();
  for (const p of yearPayments) {
    const arr = byMonth.get(p.monthKey) ?? [];
    arr.push(p);
    byMonth.set(p.monthKey, arr);
  }

  const quickByMonth = new Map<string, QuickExpense[]>();
  for (const q of yearQuickExpenses) {
    const arr = quickByMonth.get(q.monthKey) ?? [];
    arr.push(q);
    quickByMonth.set(q.monthKey, arr);
  }

  const allRows: string[][] = [];
  for (let m = 1; m <= 12; m++) {
    const mk = `${year}-${String(m).padStart(2, '0')}`;
    const monthRows = buildRowsForMonth(
      mk,
      bills,
      byMonth.get(mk) ?? [],
      categories,
      quickByMonth.get(mk) ?? []
    );
    allRows.push(...monthRows);
  }

  downloadCsvFile(`radar-contas_${year}.csv`, [CSV_HEADER, ...allRows]);
  return allRows.length;
}
