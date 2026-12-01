import { formatDateTime, formatMonthLabel } from './format';
import type { Bill, IrsCategory, Payment } from '../types';

export interface IrsCategoryMeta {
  id: Exclude<IrsCategory, 'none'>;
  label: string;
  shortLabel: string;
  examples: string;
  rate: number; // percentagem efetiva estimada sobre o valor pago
  rateLabel: string;
  capEur: number;
  color: string;
}

/**
 * Regras de referência do Código do IRS (Portugal — limites por sujeito passivo/agregado).
 * Os valores finais oficiais são sempre apurados pela Autoridade Tributária no Portal das Finanças.
 */
export const IRS_CATEGORIES: IrsCategoryMeta[] = [
  {
    id: 'general',
    label: 'Despesas Gerais Familiares',
    shortLabel: 'Desp. Gerais',
    examples: 'Eletricidade, água, telecomunicações, supermercado, combustíveis',
    rate: 0.35,
    rateLabel: '35%',
    capEur: 250,
    color: '#0071E3',
  },
  {
    id: 'health',
    label: 'Saúde',
    shortLabel: 'Saúde',
    examples: 'Seguros de saúde (Médis/Multicare), consultas, farmácia',
    rate: 0.15,
    rateLabel: '15%',
    capEur: 1000,
    color: '#10B981',
  },
  {
    id: 'education',
    label: 'Educação & Formação',
    shortLabel: 'Educação',
    examples: 'Propinas, mensalidades escolares, creche, formação certificada',
    rate: 0.3,
    rateLabel: '30%',
    capEur: 800,
    color: '#8B5CF6',
  },
  {
    id: 'housing',
    label: 'Habitação (Rendas)',
    shortLabel: 'Habitação',
    examples: 'Renda de habitação permanente com contrato registado nas Finanças',
    rate: 0.15,
    rateLabel: '15%',
    capEur: 900,
    color: '#F59E0B',
  },
  {
    id: 'iva_benefit',
    label: 'Benefício de IVA (Exigência de Fatura)',
    shortLabel: 'IVA Fatura',
    examples: 'Ginásios, oficinas auto, veterinários, passes transportes, cultura',
    // Estimativa conservadora: 15% do IVA (23%) ≈ 2,8% do valor total (passes/cultura dão 100% do IVA)
    rate: 0.028,
    rateLabel: '15%–100% IVA',
    capEur: 250,
    color: '#EC4899',
  },
  {
    id: 'elderly',
    label: 'Lares & Apoio Domiciliário',
    shortLabel: 'Lares',
    examples: 'Apoio domiciliário, lares e instituições para ascendentes',
    rate: 0.25,
    rateLabel: '25%',
    capEur: 403.75,
    color: '#6366F1',
  },
];

export const IRS_CATEGORY_MAP = new Map(IRS_CATEGORIES.map((c) => [c.id, c]));

export interface IrsCategoryProgress {
  meta: IrsCategoryMeta;
  totalSpent: number;
  estimatedDeduction: number;
  cappedDeduction: number;
  percentOfCap: number;
  reachedCap: boolean;
  paymentsCount: number;
}

export function calculateIrsSummary(
  bills: Bill[],
  yearPayments: Payment[]
): {
  categories: IrsCategoryProgress[];
  totalDeductibleSpent: number;
  totalEstimatedDeduction: number;
  eligiblePayments: Array<{ payment: Payment; bill: Bill; meta: IrsCategoryMeta }>;
} {
  const billById = new Map(bills.map((b) => [b.id, b]));
  const spentByCat = new Map<Exclude<IrsCategory, 'none'>, { spent: number; count: number }>();
  const eligiblePayments: Array<{ payment: Payment; bill: Bill; meta: IrsCategoryMeta }> = [];

  for (const payment of yearPayments) {
    if (payment.status !== 'paid') continue;
    const bill = billById.get(payment.billId);
    if (!bill || !bill.irsCategory || bill.irsCategory === 'none') continue;

    const meta = IRS_CATEGORY_MAP.get(bill.irsCategory);
    if (!meta) continue;

    const cur = spentByCat.get(bill.irsCategory) ?? { spent: 0, count: 0 };
    cur.spent += payment.amountPaid;
    cur.count += 1;
    spentByCat.set(bill.irsCategory, cur);
    eligiblePayments.push({ payment, bill, meta });
  }

  const categories: IrsCategoryProgress[] = IRS_CATEGORIES.map((meta) => {
    const agg = spentByCat.get(meta.id) ?? { spent: 0, count: 0 };
    const estimatedDeduction = agg.spent * meta.rate;
    const cappedDeduction = Math.min(meta.capEur, estimatedDeduction);
    const percentOfCap =
      meta.capEur > 0 ? Math.min(100, Math.round((cappedDeduction / meta.capEur) * 100)) : 0;
    return {
      meta,
      totalSpent: agg.spent,
      estimatedDeduction,
      cappedDeduction,
      percentOfCap,
      reachedCap: estimatedDeduction >= meta.capEur,
      paymentsCount: agg.count,
    };
  });

  const totalDeductibleSpent = categories.reduce((s, c) => s + c.totalSpent, 0);
  const totalEstimatedDeduction = categories.reduce((s, c) => s + c.cappedDeduction, 0);

  return {
    categories,
    totalDeductibleSpent,
    totalEstimatedDeduction,
    eligiblePayments: eligiblePayments.sort((a, b) =>
      a.payment.monthKey.localeCompare(b.payment.monthKey)
    ),
  };
}

export interface IrsMilestone {
  id: string;
  title: string;
  deadlineLabel: string;
  description: string;
  icsDate: string; // YYYYMMDD
  linkUrl?: string;
  linkLabel?: string;
}

/**
 * Calendário oficial de obrigações para o ano fiscal `taxYear` (declarado em `taxYear + 1`).
 */
export function getIrsMilestones(taxYear: number): IrsMilestone[] {
  const filingYear = taxYear + 1;
  return [
    {
      id: `efatura-mid-${taxYear}`,
      title: `Rever faturas pendentes de ${taxYear} (1.º semestre)`,
      deadlineLabel: `Junho ${taxYear}`,
      description: 'Dá uma vista de olhos a meio do ano no e-Fatura para não acumular faturas pendentes.',
      icsDate: `${taxYear}0630`,
      linkUrl: 'https://faturas.portaldasfinancas.gov.pt/',
      linkLabel: 'Abrir e-Fatura',
    },
    {
      id: `agregado-${taxYear}`,
      title: 'Confirmar Agregado Familiar nas Finanças',
      deadlineLabel: `Até 15 Fev ${filingYear}`,
      description: 'Verifica se o agregado familiar e dados pessoais estão atualizados no Portal das Finanças.',
      icsDate: `${filingYear}0215`,
      linkUrl: 'https://www.portaldasfinancas.gov.pt/',
      linkLabel: 'Portal das Finanças',
    },
    {
      id: `efatura-end-${taxYear}`,
      title: `Validar todas as faturas de ${taxYear} no e-Fatura`,
      deadlineLabel: `Até 25 Fev ${filingYear}`,
      description: 'Prazo crítico! Classifica todas as faturas pendentes (Saúde, Educação, Gerais, IVA) para contar no IRS.',
      icsDate: `${filingYear}0225`,
      linkUrl: 'https://faturas.portaldasfinancas.gov.pt/',
      linkLabel: 'Validar no e-Fatura',
    },
    {
      id: `deducoes-${taxYear}`,
      title: 'Conferir deduções apuradas e reclamar se faltar algo',
      deadlineLabel: `15–31 Mar ${filingYear}`,
      description: 'Confere no Portal das Finanças se os valores batem certo com o teu resumo do Radar de Contas.',
      icsDate: `${filingYear}0320`,
    },
    {
      id: `entrega-${taxYear}`,
      title: `Entregar Declaração de IRS de ${taxYear}`,
      deadlineLabel: `1 Abr – 30 Jun ${filingYear}`,
      description: 'Entrega do IRS Automático ou Modelo 3 no Portal das Finanças.',
      icsDate: `${filingYear}0410`,
      linkUrl: 'https://irs.portaldasfinancas.gov.pt/',
      linkLabel: 'Entregar IRS',
    },
    {
      id: `reembolso-${taxYear}`,
      title: 'Confirmar Nota de Liquidação / Reembolso',
      deadlineLabel: `Até 31 Jul / 31 Ago ${filingYear}`,
      description: 'Prazo legal da AT para emitir a liquidação e pagar reembolsos (ou liquidar imposto).',
      icsDate: `${filingYear}0731`,
    },
  ];
}

// --- Checklist guardada localmente neste dispositivo por utilizador + ano ---
const CHECKLIST_PREFIX = 'radar_irs_checklist_v1_';

export function loadIrsChecklist(uid: string, taxYear: number): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(`${CHECKLIST_PREFIX}${uid}_${taxYear}`);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, boolean>;
  } catch {
    return {};
  }
}

export function saveIrsChecklist(
  uid: string,
  taxYear: number,
  state: Record<string, boolean>
): void {
  try {
    localStorage.setItem(`${CHECKLIST_PREFIX}${uid}_${taxYear}`, JSON.stringify(state));
  } catch {
    // Ignora
  }
}

// --- Calendário .ics com todos os prazos oficiais do IRS ---
function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function nextIcsDate(yyyymmdd: string): string {
  const y = Number(yyyymmdd.slice(0, 4));
  const m = Number(yyyymmdd.slice(4, 6)) - 1;
  const d = Number(yyyymmdd.slice(6, 8));
  const next = new Date(y, m, d + 1);
  return `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, '0')}${String(
    next.getDate()
  ).padStart(2, '0')}`;
}

export function downloadIrsMilestonesCalendar(taxYear: number): void {
  const milestones = getIrsMilestones(taxYear);
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const events = milestones.map((m) =>
    [
      'BEGIN:VEVENT',
      `UID:radar-irs-${m.id}@radar-pessoal.app`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${m.icsDate}`,
      `DTEND;VALUE=DATE:${nextIcsDate(m.icsDate)}`,
      `SUMMARY:${escapeIcs(`IRS ${taxYear}: ${m.title}`)}`,
      `DESCRIPTION:${escapeIcs(`${m.description}${m.linkUrl ? `\nLink: ${m.linkUrl}` : ''}`)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcs(`Faltam 7 dias: ${m.title}`)}`,
      'TRIGGER:-P7D',
      'END:VALARM',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcs(`Faltam 2 dias: ${m.title}`)}`,
      'TRIGGER:-P2D',
      'END:VALARM',
      'END:VEVENT',
    ].join('\r\n')
  );

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Radar de Contas IRS//PT//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `prazos-irs-${taxYear}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// --- Exportar Dossiê de IRS em CSV PT-PT ---
function escapeCsv(val: string | number | null | undefined): string {
  const str = String(val ?? '');
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportIrsDossierCsv(
  taxYear: number,
  eligiblePayments: Array<{ payment: Payment; bill: Bill; meta: IrsCategoryMeta }>
): number {
  const header = [
    'Ano Fiscal',
    'Mês',
    'Categoria IRS',
    'Conta',
    'Valor Pago (€)',
    'Taxa Ref. IRS',
    'Dedução Estimada (€)',
    'Pago Por',
    'Data Pagamento',
    'Comprovativo Guardado',
  ];

  const rows = eligiblePayments.map(({ payment, bill, meta }) => [
    String(taxYear),
    formatMonthLabel(payment.monthKey),
    meta.label,
    bill.name,
    payment.amountPaid.toFixed(2).replace('.', ','),
    meta.rateLabel,
    (payment.amountPaid * meta.rate).toFixed(2).replace('.', ','),
    payment.paidByName ?? '',
    formatDateTime(payment.paidAt),
    payment.receipt ? payment.receipt.fileName : 'Sem anexo',
  ]);

  const csv =
    '\uFEFF' + [header, ...rows].map((r) => r.map(escapeCsv).join(';')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dossie-irs-${taxYear}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  return rows.length;
}
