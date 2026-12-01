import { useMemo } from 'react';
import {
  Award,
  CheckSquare,
  Copy,
  Flame,
  PiggyBank,
  Printer,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { calculateHabitStreak, toDateKey } from '../../lib/dates';
import { formatEuro, formatMonthLabel, getDaysInMonth, parseMonthKey } from '../../lib/format';
import type { MonthlyBillItem } from '../../types';
import { Modal } from '../ui/Modal';

interface MonthlyWrappedModalProps {
  open: boolean;
  onClose: () => void;
  monthlyItems: MonthlyBillItem[];
  prevMonthItems: MonthlyBillItem[];
}

export function MonthlyWrappedModal({
  open,
  onClose,
  monthlyItems,
  prevMonthItems,
}: MonthlyWrappedModalProps) {
  const {
    selectedMonth,
    quickExpenses,
    prevQuickExpenses,
    categories,
    bankAccounts,
    savingsGoals,
    showToast,
  } = useApp();
  const { habits, tasks, calendarEvents } = useHub();

  const stats = useMemo(() => {
    const billsTotal = monthlyItems.reduce((s, i) => s + i.effectiveAmount, 0);
    const quickTotal = quickExpenses.reduce((s, e) => s + e.amount, 0);
    const totalOutflow = billsTotal + quickTotal;

    const prevBills = prevMonthItems.reduce((s, i) => s + i.effectiveAmount, 0);
    const prevQuick = prevQuickExpenses.reduce((s, e) => s + e.amount, 0);
    const prevTotal = prevBills + prevQuick;
    const deltaPct = prevTotal > 0 ? Math.round(((totalOutflow - prevTotal) / prevTotal) * 100) : null;

    // Dias a 0 € no mês
    const { year, month } = parseMonthKey(selectedMonth);
    const totalDays = getDaysInMonth(selectedMonth);
    const now = new Date();
    const maxDay =
      now.getFullYear() === year && now.getMonth() + 1 === month ? now.getDate() : totalDays;
    const spendDays = new Set<string>();
    for (const q of quickExpenses) {
      spendDays.add(toDateKey(new Date(q.spentAt)));
    }
    for (const item of monthlyItems) {
      if (item.isPaid && item.payment?.paidAt) {
        spendDays.add(toDateKey(new Date(item.payment.paidAt)));
      }
    }
    let zeroDays = 0;
    for (let d = 1; d <= maxDay; d++) {
      const key = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (!spendDays.has(key)) zeroDays++;
    }

    // Categoria #1
    const catTotals = new Map<string, number>();
    for (const i of monthlyItems) {
      catTotals.set(i.bill.categoryId, (catTotals.get(i.bill.categoryId) ?? 0) + i.effectiveAmount);
    }
    for (const q of quickExpenses) {
      if (q.categoryId) {
        catTotals.set(q.categoryId, (catTotals.get(q.categoryId) ?? 0) + q.amount);
      }
    }
    let topCatName = 'Sem gastos';
    let topCatAmount = 0;
    for (const [cid, amt] of catTotals.entries()) {
      if (amt > topCatAmount) {
        topCatAmount = amt;
        topCatName = categories.find((c) => c.id === cid)?.name ?? 'Outros';
      }
    }

    // Melhor hábito & streak
    let bestHabitName = '—';
    let bestStreak = 0;
    let monthHabitCheckins = 0;
    for (const h of habits) {
      const { current, best } = calculateHabitStreak(h.completedDates);
      const peak = Math.max(current, best);
      if (peak > bestStreak) {
        bestStreak = peak;
        bestHabitName = h.name;
      }
      monthHabitCheckins += h.completedDates.filter((d) => d.startsWith(selectedMonth)).length;
    }

    const completedTasksCount = tasks.filter(
      (t) => t.completed && (!t.completedAt || t.completedAt.startsWith(selectedMonth))
    ).length;

    const monthEventsCount = calendarEvents.filter((ev) => ev.date.startsWith(selectedMonth)).length;
    const totalWallet = bankAccounts.reduce((s, a) => s + a.balance, 0);
    const totalSaved = savingsGoals.reduce((s, g) => s + g.currentAmount, 0);

    return {
      totalOutflow,
      deltaPct,
      zeroDays,
      maxDay,
      topCatName,
      topCatAmount,
      bestHabitName,
      bestStreak,
      monthHabitCheckins,
      completedTasksCount,
      monthEventsCount,
      totalWallet,
      totalSaved,
    };
  }, [
    monthlyItems,
    prevMonthItems,
    quickExpenses,
    prevQuickExpenses,
    selectedMonth,
    categories,
    habits,
    tasks,
    calendarEvents,
    bankAccounts,
    savingsGoals,
  ]);

  const monthLabel = formatMonthLabel(selectedMonth);

  const handleCopyText = async () => {
    const lines = [
      `✨ Radar Pessoal — Resumo de ${monthLabel}`,
      `💸 Total gasto: ${formatEuro(stats.totalOutflow)}${
        stats.deltaPct !== null
          ? ` (${stats.deltaPct > 0 ? '+' : ''}${stats.deltaPct}% vs mês anterior)`
          : ''
      }`,
      `🟢 Dias a 0 €: ${stats.zeroDays} de ${stats.maxDay} dias`,
      `🏆 Maior categoria: ${stats.topCatName} (${formatEuro(stats.topCatAmount)})`,
      `💳 Total Cartões & Carteira: ${formatEuro(stats.totalWallet)} · Mealheiros: ${formatEuro(
        stats.totalSaved
      )}`,
      `🔥 Hábitos cumpridos no mês: ${stats.monthHabitCheckins} (melhor streak: ${stats.bestHabitName} · ${stats.bestStreak}d)`,
      `✅ Tarefas concluídas: ${stats.completedTasksCount} · Eventos na Agenda: ${stats.monthEventsCount}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Resumo do Mês copiado!');
    } catch {
      showToast('Não foi possível copiar.', 'error');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Wrapped · ${monthLabel}`}
      subtitle="O teu balanço completo de Finanças, Hábitos e Rotina num relance"
      maxWidthClass="sm:max-w-xl"
    >
      <div className="space-y-4">
        {/* Hero Banner estilo Apple Wrapped */}
        <div
          className="rounded-3xl p-5 text-white relative overflow-hidden"
          style={{
            background:
              'linear-gradient(135deg, #0F172A 0%, #1D4ED8 55%, #4F46E5 100%)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Resumo Mensal
            </span>
            {stats.deltaPct !== null && (
              <span
                className={`inline-flex items-center gap-1 text-[11.5px] font-bold px-2.5 py-1 rounded-full tabular-nums ${
                  stats.deltaPct <= 0
                    ? 'bg-emerald-400/20 text-emerald-200'
                    : 'bg-amber-400/20 text-amber-200'
                }`}
              >
                {stats.deltaPct <= 0 ? (
                  <TrendingDown className="w-3.5 h-3.5" />
                ) : (
                  <TrendingUp className="w-3.5 h-3.5" />
                )}
                {stats.deltaPct > 0 ? `+${stats.deltaPct}%` : `${stats.deltaPct}%`} vs mês ant.
              </span>
            )}
          </div>

          <p className="text-[12px] text-white/70 uppercase tracking-wider font-semibold">
            Total gasto em {monthLabel}
          </p>
          <p className="font-display text-[36px] font-bold tracking-[-0.03em] tabular-nums money-sensitive leading-tight mt-0.5">
            {formatEuro(stats.totalOutflow)}
          </p>
          <p className="text-[12.5px] text-white/80 mt-2">
            Categoria #1: <strong className="text-white">{stats.topCatName}</strong>{' '}
            <span className="money-sensitive">({formatEuro(stats.topCatAmount)})</span>
          </p>
        </div>

        {/* Grelha 2x2 de Conquistas */}
        <div className="grid grid-cols-2 gap-3 stagger-children">
          <div className="surface-panel rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-emerald-500 mb-1.5">
              <Award className="w-4 h-4" />
              <span className="text-[11.5px] font-bold uppercase tracking-wide">Dias a 0 €</span>
            </div>
            <p className="font-display text-[24px] font-bold text-[#1D1D1F] tabular-nums leading-none">
              {stats.zeroDays}
              <span className="text-[13px] font-medium text-[#86868B]"> / {stats.maxDay}</span>
            </p>
            <p className="text-[11.5px] text-[#6E6E73] mt-1">dias sem gastar nada</p>
          </div>

          <div className="surface-panel rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-amber-500 mb-1.5">
              <Flame className="w-4 h-4" />
              <span className="text-[11.5px] font-bold uppercase tracking-wide">Hábitos</span>
            </div>
            <p className="font-display text-[24px] font-bold text-[#1D1D1F] tabular-nums leading-none">
              {stats.bestStreak}d
            </p>
            <p className="text-[11.5px] text-[#6E6E73] mt-1 truncate">
              {stats.bestStreak > 0
                ? `Recorde: ${stats.bestHabitName}`
                : `${stats.monthHabitCheckins} check-ins no mês`}
            </p>
          </div>

          <div className="surface-panel rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-[#0071E3] mb-1.5">
              <Wallet className="w-4 h-4" />
              <span className="text-[11.5px] font-bold uppercase tracking-wide">Património</span>
            </div>
            <p className="font-display text-[20px] font-bold text-[#1D1D1F] tabular-nums money-sensitive leading-tight">
              {formatEuro(stats.totalWallet)}
            </p>
            <p className="text-[11.5px] text-[#6E6E73] mt-1 inline-flex items-center gap-1 money-sensitive">
              <PiggyBank className="w-3.5 h-3.5 text-indigo-400" />
              Mealheiros: {formatEuro(stats.totalSaved)}
            </p>
          </div>

          <div className="surface-panel rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-indigo-400 mb-1.5">
              <CheckSquare className="w-4 h-4" />
              <span className="text-[11.5px] font-bold uppercase tracking-wide">Produtividade</span>
            </div>
            <p className="font-display text-[24px] font-bold text-[#1D1D1F] tabular-nums leading-none">
              {stats.completedTasksCount}
            </p>
            <p className="text-[11.5px] text-[#6E6E73] mt-1">
              tarefas feitas · {stats.monthEventsCount} eventos
            </p>
          </div>
        </div>

        {/* Ações */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopyText}
            className="flex-1 h-11 rounded-2xl surface-tile text-[#1D1D1F] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Copy className="w-4 h-4 text-[#0071E3]" />
            <span>Copiar Resumo</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 h-11 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm shadow-[#0071E3]/25"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir / PDF</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
