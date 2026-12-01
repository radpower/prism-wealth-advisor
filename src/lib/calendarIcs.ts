import { FREQUENCY_LABELS, getBillDueDate } from './billing';
import { formatEuro } from './format';
import type { Bill, CalendarEvent } from '../types';

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function formatIcsDateTimeUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function getRruleForFrequency(frequency: Bill['frequency']): string | null {
  switch (frequency) {
    case 'monthly':
      return 'RRULE:FREQ=MONTHLY';
    case 'bimonthly':
      return 'RRULE:FREQ=MONTHLY;INTERVAL=2';
    case 'quarterly':
      return 'RRULE:FREQ=MONTHLY;INTERVAL=3';
    case 'annual':
      return 'RRULE:FREQ=YEARLY';
    default:
      return null;
  }
}

function buildVEvent(bill: Bill, monthKey: string): string {
  const { date } = getBillDueDate(bill.dueDay, monthKey);
  const nextDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  const dtStamp = formatIcsDateTimeUtc(new Date());
  const rrule = getRruleForFrequency(bill.frequency);

  const summary = bill.isDirectDebit
    ? `Débito Direto: ${bill.name} (${formatEuro(bill.amount)})`
    : `Pagar: ${bill.name} (${formatEuro(bill.amount)})`;
  const descParts = [
    `Conta: ${bill.name}`,
    `Valor: ${formatEuro(bill.amount)}${bill.isVariable ? ' (estimado)' : ''}`,
    `Recorrência: ${FREQUENCY_LABELS[bill.frequency]}`,
  ];
  if (bill.isDirectDebit) descParts.push('Modo: Débito Direto');
  if (bill.paymentReference) descParts.push(`IBAN / Ref.: ${bill.paymentReference}`);
  if (bill.notes) descParts.push(`Notas: ${bill.notes}`);
  descParts.push('Gerido em Radar Pessoal');

  const lines = [
    'BEGIN:VEVENT',
    `UID:radar-${bill.id}-${monthKey}@radar-pessoal.app`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${formatIcsDate(date)}`,
    `DTEND;VALUE=DATE:${formatIcsDate(nextDay)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
    ...(rrule ? [rrule] : []),
    // Alarme nativo 2 dias antes às 09:00
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(
      bill.isDirectDebit
        ? `${bill.name} (${formatEuro(bill.amount)}) será debitada em 2 dias.`
        : `${bill.name} (${formatEuro(bill.amount)}) vence em 2 dias.`
    )}`,
    'TRIGGER:-P2D',
    'END:VALARM',
    // Alarme no próprio dia
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(
      bill.isDirectDebit
        ? `Hoje é debitada: ${bill.name} (${formatEuro(bill.amount)}).`
        : `Hoje vence: ${bill.name} (${formatEuro(bill.amount)}).`
    )}`,
    'TRIGGER:PT9H',
    'END:VALARM',
    'END:VEVENT',
  ];

  return lines.join('\r\n');
}

function triggerIcsDownload(filename: string, events: string[]): void {
  const calendar = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Radar de Contas//PT//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([calendar], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadBillCalendarReminder(bill: Bill, monthKey: string): void {
  const slug = bill.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  triggerIcsDownload(`lembrete-${slug || 'conta'}.ics`, [buildVEvent(bill, monthKey)]);
}

export function downloadMonthCalendarReminders(bills: Bill[], monthKey: string): number {
  if (bills.length === 0) return 0;
  const events = bills.map((b) => buildVEvent(b, monthKey));
  triggerIcsDownload(`radar-contas-lembretes-${monthKey}.ics`, events);
  return bills.length;
}

export function downloadCalendarEventIcs(ev: CalendarEvent): void {
  const [y, m, d] = ev.date.split('-').map(Number);
  const dtStamp = formatIcsDateTimeUtc(new Date());
  const descParts: string[] = [];
  if (ev.course) descParts.push(`Cadeira: ${ev.course}`);
  if (ev.weightPct !== null) descParts.push(`Peso na nota: ${ev.weightPct}%`);
  if (ev.notes) descParts.push(ev.notes);
  descParts.push('Gerido em Radar Pessoal');

  const lines: string[] = [
    'BEGIN:VEVENT',
    `UID:radar-ev-${ev.id}@radar-pessoal.app`,
    `DTSTAMP:${dtStamp}`,
  ];

  if (ev.time && /^\d{2}:\d{2}$/.test(ev.time)) {
    const [hh, mm] = ev.time.split(':').map(Number);
    const start = new Date(y, m - 1, d, hh, mm, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const fmtLocal = (dt: Date) =>
      `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(
        dt.getMinutes()
      )}00`;
    lines.push(`DTSTART:${fmtLocal(start)}`);
    lines.push(`DTEND:${fmtLocal(end)}`);
  } else {
    const start = new Date(y, m - 1, d);
    const nextDay = new Date(y, m - 1, d + 1);
    lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(start)}`);
    lines.push(`DTEND;VALUE=DATE:${formatIcsDate(nextDay)}`);
  }

  lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
  if (ev.location) {
    lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
  }
  lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Lembrete: ${ev.title}`)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Em breve: ${ev.title}`)}`,
    'TRIGGER:-PT2H',
    'END:VALARM',
    'END:VEVENT'
  );

  const slug = ev.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  triggerIcsDownload(`evento-${slug || 'agenda'}.ics`, [lines.join('\r\n')]);
}
