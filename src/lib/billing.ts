import type {
  Bill,
  BillFrequency,
  Category,
  DueAlertLevel,
  MonthlyBillItem,
  Payment,
  ReserveBreakdownItem,
} from '../types';
import { getDaysInMonth, monthDiff, parseMonthKey } from './format';

export const FREQUENCY_LABELS: Record<BillFrequency, string> = {
  once: 'Única',
  monthly: 'Mensal',
  bimonthly: 'Bimestral',
  quarterly: 'Trimestral',
  annual: 'Anual',
};

export const FREQUENCY_DIVISOR: Partial<Record<BillFrequency, number>> = {
  bimonthly: 2,
  quarterly: 3,
  annual: 12,
};

/**
 * Determina se uma conta vence no mês indicado (YYYY-MM).
 */
export function isBillDueInMonth(bill: Bill, monthKey: string): boolean {
  const diff = monthDiff(bill.startMonth, monthKey);
  if (diff < 0) return false;
  if (bill.endMonth && monthDiff(bill.endMonth, monthKey) > 0) return false;

  switch (bill.frequency) {
    case 'once':
      return diff === 0;
    case 'monthly':
      return true;
    case 'bimonthly':
      return diff % 2 === 0;
    case 'quarterly':
      return diff % 3 === 0;
    case 'annual':
      return diff % 12 === 0;
    default:
      return false;
  }
}

/**
 * Calcula a data exata de vencimento da conta no mês, ajustando dias como 31 em Fevereiro.
 */
export function getBillDueDate(dueDay: number, monthKey: string): { date: Date; dayClamped: number } {
  const { year, month } = parseMonthKey(monthKey);
  const maxDay = getDaysInMonth(monthKey);
  const dayClamped = Math.min(Math.max(1, dueDay), maxDay);
  const date = new Date(year, month - 1, dayClamped, 23, 59, 59, 999);
  return { date, dayClamped };
}

/**
 * Calcula quantos dias faltam até ao vencimento (negativo = em atraso).
 */
export function computeDaysUntilDue(dueDate: Date): number {
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startOfDue = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((startOfDue.getTime() - startOfToday.getTime()) / msPerDay);
}

/**
 * Combina contas ativas + pagamentos registados no mês selecionado.
 * Também preserva pagamentos históricos caso a conta original tenha sido arquivada/eliminada.
 */
export function buildMonthlyBillItems(
  bills: Bill[],
  payments: Payment[],
  categories: Category[],
  monthKey: string
): MonthlyBillItem[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const paymentByBillId = new Map(payments.map((p) => [p.billId, p]));
  const billIdsIncluded = new Set<string>();
  const items: MonthlyBillItem[] = [];

  for (const bill of bills) {
    const payment = paymentByBillId.get(bill.id) ?? null;
    const dueThisMonth = bill.isActive && isBillDueInMonth(bill, monthKey);

    // Mostra se vence este mês OU se já tem um pagamento registado neste mês
    if (!dueThisMonth && !payment) continue;

    billIdsIncluded.add(bill.id);
    const isPaid = payment?.status === 'paid';
    const { date, dayClamped } = getBillDueDate(bill.dueDay, monthKey);
    const daysUntilDue = computeDaysUntilDue(date);

    let alertLevel: DueAlertLevel = 'normal';
    if (isPaid) {
      alertLevel = 'paid';
    } else if (daysUntilDue < 0) {
      alertLevel = 'overdue';
    } else if (daysUntilDue <= 5) {
      alertLevel = 'soon';
    }

    const effectiveAmount = isPaid && payment ? payment.amountPaid : bill.amount;

    items.push({
      bill,
      payment,
      category: categoryMap.get(bill.categoryId) ?? null,
      isPaid,
      effectiveAmount,
      dueDate: date,
      dueDayClamped: dayClamped,
      alertLevel,
      daysUntilDue,
    });
  }

  // Pagamentos órfãos de contas eliminadas no passado (para preservar o histórico mensal)
  for (const payment of payments) {
    if (billIdsIncluded.has(payment.billId)) continue;
    const syntheticBill: Bill = {
      id: payment.billId,
      name: payment.billNameSnapshot,
      categoryId: payment.categoryIdSnapshot,
      amount: payment.expectedAmount,
      isVariable: false,
      dueDay: 1,
      frequency: 'once',
      startMonth: payment.monthKey,
      endMonth: payment.monthKey,
      isActive: false,
      notes: payment.notes,
      createdBy: payment.paidByUid ?? '',
    };
    const isPaid = payment.status === 'paid';
    const { date, dayClamped } = getBillDueDate(1, monthKey);
    items.push({
      bill: syntheticBill,
      payment,
      category: categoryMap.get(payment.categoryIdSnapshot) ?? null,
      isPaid,
      effectiveAmount: isPaid ? payment.amountPaid : payment.expectedAmount,
      dueDate: date,
      dueDayClamped: dayClamped,
      alertLevel: isPaid ? 'paid' : 'normal',
      daysUntilDue: 0,
    });
  }

  // Ordenação inteligente: pendentes em atraso/próximas primeiro, depois por dia de vencimento, pagas no fim
  return items.sort((a, b) => {
    if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
    if (a.dueDayClamped !== b.dueDayClamped) return a.dueDayClamped - b.dueDayClamped;
    return a.bill.name.localeCompare(b.bill.name, 'pt-PT');
  });
}

/**
 * Calcula o Fundo de Manobra (Diluidor Anual):
 * soma quanto pôr de lado por mês para contas ativas não-mensais
 * (bimestrais / 2, trimestrais / 3, anuais / 12).
 */
export function calculateReserveFund(
  bills: Bill[],
  categories: Category[]
): { monthlyTotal: number; annualTotal: number; breakdown: ReserveBreakdownItem[] } {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const breakdown: ReserveBreakdownItem[] = [];

  for (const bill of bills) {
    if (!bill.isActive) continue;
    const divisor = FREQUENCY_DIVISOR[bill.frequency];
    if (!divisor) continue;

    const monthlyReserve = bill.amount / divisor;
    breakdown.push({
      bill,
      category: categoryMap.get(bill.categoryId) ?? null,
      divisor,
      monthlyReserve,
    });
  }

  breakdown.sort((a, b) => b.monthlyReserve - a.monthlyReserve);
  const monthlyTotal = breakdown.reduce((sum, item) => sum + item.monthlyReserve, 0);

  return {
    monthlyTotal,
    annualTotal: monthlyTotal * 12,
    breakdown,
  };
}
