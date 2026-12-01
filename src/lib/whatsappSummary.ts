import { formatEuro, formatMonthLabel } from './format';
import type { MonthlyBillItem, QuickExpense } from '../types';

export function buildWhatsAppMonthSummary(
  title: string,
  monthKey: string,
  items: MonthlyBillItem[],
  reserveMonthly: number,
  quickExpenses: QuickExpense[] = [],
  monthlyBudget?: number | null
): string {
  const paidItems = items.filter((i) => i.isPaid);
  const pendingItems = items.filter((i) => !i.isPaid);

  const paidTotal = paidItems.reduce((s, i) => s + i.effectiveAmount, 0);
  const pendingTotal = pendingItems.reduce((s, i) => s + i.effectiveAmount, 0);
  const quickTotal = quickExpenses.reduce((s, e) => s + e.amount, 0);
  const monthTotal = paidTotal + pendingTotal + quickTotal;

  const lines: string[] = [
    `📊 *Radar de Contas — ${formatMonthLabel(monthKey)}*`,
    `👤 ${title}`,
    '',
    `💰 Total do mês: *${formatEuro(monthTotal)}*`,
    `✅ Contas pagas (${paidItems.length}): ${formatEuro(paidTotal)}`,
    `⏳ Contas pendentes (${pendingItems.length}): ${formatEuro(pendingTotal)}`,
  ];

  if (quickExpenses.length > 0) {
    lines.push(`⚡ Gastos rápidos (${quickExpenses.length}×): ${formatEuro(quickTotal)}`);
  }

  if (monthlyBudget && monthlyBudget > 0) {
    const free = monthlyBudget - (monthTotal + reserveMonthly);
    lines.push(`💳 Saldo livre: *${formatEuro(free)}* (orçamento ${formatEuro(monthlyBudget)})`);
  }

  if (pendingItems.length > 0) {
    lines.push('', '*Por pagar:*');
    for (const item of pendingItems) {
      const dueNote =
        item.alertLevel === 'overdue' ? 'em atraso!' : `dia ${item.dueDayClamped}`;
      lines.push(`• ${item.bill.name} — ${formatEuro(item.effectiveAmount)} (${dueNote})`);
    }
  } else if (items.length > 0) {
    lines.push('', '🎉 Todas as contas deste mês estão liquidadas!');
  }

  if (reserveMonthly > 0) {
    lines.push('', `🐷 Fundo de manobra mensal: *${formatEuro(reserveMonthly)}/mês*`);
  }

  return lines.join('\n');
}

export async function shareOrCopyWhatsAppSummary(
  text: string
): Promise<'shared' | 'copied'> {
  const isTouchMobile =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isTouchMobile) {
    try {
      await navigator.share({
        title: 'Radar de Contas',
        text,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
    }
  }

  await navigator.clipboard.writeText(text);
  return 'copied';
}
