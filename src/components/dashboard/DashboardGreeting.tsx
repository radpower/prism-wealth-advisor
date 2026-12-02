import { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { formatEuro, formatMonthLabel } from '../../lib/format';
import type { MonthlyBillItem, QuickExpense } from '../../types';

interface DashboardGreetingProps {
  userName: string;
  selectedMonth: string;
  items: MonthlyBillItem[];
  quickExpenses: QuickExpense[];
}

function getTimeGreeting(isPt: boolean): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return isPt ? 'Bom dia' : 'Good morning';
  if (h >= 12 && h < 20) return isPt ? 'Boa tarde' : 'Good afternoon';
  return isPt ? 'Boa noite' : 'Good evening';
}

export function DashboardGreeting({
  userName,
  selectedMonth,
  items,
  quickExpenses,
}: DashboardGreetingProps) {
  const { isPt, tx } = useApp();
  const firstName = userName.trim().split(/\s+/)[0] || tx('User', 'Utilizador');
  const greeting = getTimeGreeting(isPt);

  const pulse = useMemo(() => {
    const overdue = items.filter((i) => !i.isPaid && i.alertLevel === 'overdue' && !i.bill.isDirectDebit);
    if (overdue.length > 0) {
      const sum = overdue.reduce((s, i) => s + i.effectiveAmount, 0);
      return {
        dot: 'bg-red-500',
        textColor: 'text-red-600',
        label:
          overdue.length === 1
            ? tx(
                `1 overdue bill (${overdue[0].bill.name} · ${formatEuro(sum)})`,
                `1 conta em atraso (${overdue[0].bill.name} · ${formatEuro(sum)})`
              )
            : tx(
                `${overdue.length} overdue bills (${formatEuro(sum)})`,
                `${overdue.length} contas em atraso (${formatEuro(sum)})`
              ),
      };
    }

    const unconfirmedDebits = items.filter(
      (i) => !i.isPaid && i.alertLevel === 'overdue' && i.bill.isDirectDebit
    );
    if (unconfirmedDebits.length > 0) {
      const sum = unconfirmedDebits.reduce((s, i) => s + i.effectiveAmount, 0);
      return {
        dot: 'bg-amber-500',
        textColor: 'text-[#6E6E73]',
        label:
          unconfirmedDebits.length === 1
            ? tx(
                `Direct debit to confirm: ${unconfirmedDebits[0].bill.name} (${formatEuro(sum)})`,
                `Débito direto por confirmar: ${unconfirmedDebits[0].bill.name} (${formatEuro(sum)})`
              )
            : tx(
                `${unconfirmedDebits.length} direct debits to confirm (${formatEuro(sum)})`,
                `${unconfirmedDebits.length} débitos diretos por confirmar (${formatEuro(sum)})`
              ),
      };
    }

    const soon = items
      .filter((i) => !i.isPaid && i.daysUntilDue >= 0 && i.daysUntilDue <= 7)
      .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

    if (soon.length > 0) {
      const next = soon[0];
      const when =
        next.daysUntilDue === 0
          ? tx('today', 'hoje')
          : next.daysUntilDue === 1
          ? tx('tomorrow', 'amanhã')
          : tx(`in ${next.daysUntilDue} days`, `em ${next.daysUntilDue} dias`);
      return {
        dot: 'bg-amber-500',
        textColor: 'text-[#6E6E73]',
        label: next.bill.isDirectDebit
          ? tx(
              `Next debit: ${next.bill.name} debits ${when} (${formatEuro(next.effectiveAmount)})`,
              `Próximo débito: ${next.bill.name} é debitada ${when} (${formatEuro(next.effectiveAmount)})`
            )
          : tx(
              `Next bill: ${next.bill.name} due ${when} (${formatEuro(next.effectiveAmount)})`,
              `Próxima conta: ${next.bill.name} vence ${when} (${formatEuro(next.effectiveAmount)})`
            ),
      };
    }

    const pending = items.filter((i) => !i.isPaid);
    if (items.length > 0 && pending.length === 0) {
      return {
        dot: 'bg-emerald-500',
        textColor: 'text-emerald-700',
        label: tx(
          `All caught up — every bill in ${formatMonthLabel(selectedMonth)} is paid`,
          `Tudo em dia — todas as contas de ${formatMonthLabel(selectedMonth)} estão pagas`
        ),
      };
    }

    if (pending.length > 0) {
      const next = [...pending].sort((a, b) => a.dueDayClamped - b.dueDayClamped)[0];
      return {
        dot: 'bg-[#0071E3]',
        textColor: 'text-[#6E6E73]',
        label: tx(
          `${pending.length} pending ${pending.length === 1 ? 'bill' : 'bills'} · next on day ${next.dueDayClamped}`,
          `${pending.length} ${pending.length === 1 ? 'conta pendente' : 'contas pendentes'} · próxima dia ${next.dueDayClamped}`
        ),
      };
    }

    if (quickExpenses.length > 0) {
      return {
        dot: 'bg-[#0071E3]',
        textColor: 'text-[#6E6E73]',
        label: tx(
          `${quickExpenses.length} quick ${quickExpenses.length === 1 ? 'expense' : 'expenses'} logged in ${formatMonthLabel(selectedMonth)}`,
          `${quickExpenses.length} ${quickExpenses.length === 1 ? 'gasto rápido registado' : 'gastos rápidos registados'} em ${formatMonthLabel(selectedMonth)}`
        ),
      };
    }

    return {
      dot: 'bg-emerald-500',
      textColor: 'text-[#6E6E73]',
      label: tx(
        `Ready to track ${formatMonthLabel(selectedMonth)}`,
        `Pronto para acompanhar ${formatMonthLabel(selectedMonth)}`
      ),
    };
  }, [items, quickExpenses, selectedMonth, tx]);

  return (
    <div className="flex flex-col gap-1 min-w-0 flex-1">
      <h2 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.03em] text-[#1D1D1F] leading-tight truncate">
        {greeting}, {firstName}
      </h2>
      <div className="flex items-center gap-2 text-[13px] font-medium min-w-0">
        <span className={`w-2 h-2 rounded-full shrink-0 ${pulse.dot}`} />
        <span
          className={`${pulse.textColor} truncate min-w-0 ${
            pulse.label.includes('€') ? 'money-sensitive' : ''
          }`}
        >
          {pulse.label}
        </span>
      </div>
    </div>
  );
}
