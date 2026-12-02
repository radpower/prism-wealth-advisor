import { getCurrentLang } from './i18n';

const MONTHS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTHS_FULL_PT = [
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

const MONTHS_FULL_EN = [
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

const WEEKDAYS_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAYS_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayDateKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toDateKey(dt);
}

export function daysUntilDateKey(dateKey: string, refKey: string = todayDateKey()): number {
  const a = parseDateKey(refKey);
  const b = parseDateKey(dateKey);
  const diffMs = b.getTime() - a.getTime();
  return Math.round(diffMs / 86_400_000);
}

export function formatDateShortPt(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  const pt = getCurrentLang() === 'pt';
  const wd = (pt ? WEEKDAYS_SHORT_PT : WEEKDAYS_SHORT_EN)[dt.getDay()];
  const mo = (pt ? MONTHS_PT : MONTHS_EN)[dt.getMonth()];
  return `${wd}, ${dt.getDate()} ${mo}`;
}

export function formatMonthYearPt(year: number, monthIndex0: number): string {
  const names = getCurrentLang() === 'pt' ? MONTHS_FULL_PT : MONTHS_FULL_EN;
  return `${names[monthIndex0]} ${year}`;
}

export function formatCountdownPt(days: number): string {
  const pt = getCurrentLang() === 'pt';
  if (days < 0) {
    const abs = Math.abs(days);
    return pt ? `há ${abs} ${abs === 1 ? 'dia' : 'dias'}` : `${abs} ${abs === 1 ? 'day' : 'days'} ago`;
  }
  if (days === 0) return pt ? 'Hoje' : 'Today';
  if (days === 1) return pt ? 'Amanhã' : 'Tomorrow';
  return pt ? `em ${days} dias` : `in ${days} days`;
}

/** Constrói grelha de 42 dias (Seg a Dom) para um calendário mensal */
export function buildMonthGrid(year: number, monthIndex0: number): Array<{
  dateKey: string;
  day: number;
  inMonth: boolean;
}> {
  const first = new Date(year, monthIndex0, 1, 12, 0, 0);
  // Segunda = 0 .. Domingo = 6
  const startOffset = (first.getDay() + 6) % 7;
  const start = new Date(year, monthIndex0, 1 - startOffset, 12, 0, 0);

  const cells: Array<{ dateKey: string; day: number; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12, 0, 0);
    cells.push({
      dateKey: toDateKey(cur),
      day: cur.getDate(),
      inMonth: cur.getMonth() === monthIndex0 && cur.getFullYear() === year,
    });
  }
  return cells;
}

/** Calcula a semana (Seg..Dom) que contém dateKey */
export function getWeekDateKeys(anchorKey: string = todayDateKey()): string[] {
  const dt = parseDateKey(anchorKey);
  const offset = (dt.getDay() + 6) % 7;
  const monday = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() - offset, 12, 0, 0);
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 12, 0, 0);
    keys.push(toDateKey(cur));
  }
  return keys;
}

/** Calcula a sequência atual (streak) de dias consecutivos num hábito */
export function calculateHabitStreak(completedDates: string[]): { current: number; best: number } {
  const set = new Set(completedDates);
  const today = todayDateKey();
  const yesterday = shiftDateKey(today, -1);

  let current = 0;
  let cursor = set.has(today) ? today : set.has(yesterday) ? yesterday : null;
  while (cursor && set.has(cursor)) {
    current++;
    cursor = shiftDateKey(cursor, -1);
  }

  // Melhor sequência histórica
  const sorted = Array.from(set).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    if (prev && shiftDateKey(prev, 1) === d) {
      run++;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prev = d;
  }

  return { current, best };
}
