import { getCurrentLang } from './i18n';

const euroFormatter = new Intl.NumberFormat('pt-PT', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateTimeFormatterPt = new Intl.DateTimeFormat('pt-PT', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const dateTimeFormatterEn = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const shortDateFormatterPt = new Intl.DateTimeFormat('pt-PT', {
  day: '2-digit',
  month: 'short',
});

const shortDateFormatterEn = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
});

export const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatEuro(value: number): string {
  return euroFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return (getCurrentLang() === 'pt' ? dateTimeFormatterPt : dateTimeFormatterEn).format(d);
}

export function formatShortDate(date: Date): string {
  return (getCurrentLang() === 'pt' ? shortDateFormatterPt : shortDateFormatterEn).format(date);
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function parseMonthKey(monthKey: string): { year: number; month: number } {
  const [y, m] = monthKey.split('-').map(Number);
  return { year: y, month: m }; // month: 1..12
}

export function formatMonthLabel(monthKey: string): string {
  const { year, month } = parseMonthKey(monthKey);
  const names = getCurrentLang() === 'pt' ? MONTH_NAMES_PT : MONTH_NAMES_EN;
  return `${names[month - 1] ?? ''} ${year}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const { year, month } = parseMonthKey(monthKey);
  const d = new Date(year, month - 1 + deltaMonths, 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function monthDiff(fromMonthKey: string, toMonthKey: string): number {
  const a = parseMonthKey(fromMonthKey);
  const b = parseMonthKey(toMonthKey);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

export const monthsBetween = monthDiff;

export function getDaysInMonth(monthKey: string): number {
  const { year, month } = parseMonthKey(monthKey);
  return new Date(year, month, 0).getDate();
}

export function parseCurrencyInput(raw: string): number | null {
  let normalized = raw
    .trim()
    .replace(/[\s\u00A0]+/g, '')
    .replace(/€/g, '');
  if (!normalized) return null;

  // Suporta separadores de milhares PT (1.250,50) e EN (1,250.50)
  const lastComma = normalized.lastIndexOf(',');
  const lastDot = normalized.lastIndexOf('.');
  if (lastComma > lastDot) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > lastComma) {
    normalized = normalized.replace(/,/g, '');
  } else if (lastComma !== -1) {
    normalized = normalized.replace(',', '.');
  }

  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 100) / 100;
}

/**
 * Permite apenas URLs externas seguras (http/https/mailto/tel), bloqueando javascript:/data:/vbscript:.
 */
export function getSafeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    ) {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}
