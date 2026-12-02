import { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Pencil,
  PiggyBank,
  Wallet,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FREQUENCY_LABELS } from '../../lib/billing';
import {
  formatEuro,
  getCurrentMonthKey,
  getDaysInMonth,
  MONTH_NAMES_PT,
  parseMonthKey,
} from '../../lib/format';
import type { MonthlyBillItem, QuickExpense, ReserveBreakdownItem } from '../../types';
import { AnimatedEuro } from '../ui/AnimatedEuro';
import { BrandAvatar } from '../ui/BrandAvatar';
import { IncomeManagerModal } from './IncomeManagerModal';
import { SpendingPaceChart } from './SpendingPaceChart';

interface SummaryCardsProps {
  items: MonthlyBillItem[];
  quickExpenses: QuickExpense[];
  prevMonthItems: MonthlyBillItem[];
  prevQuickExpenses: QuickExpense[];
  selectedMonth: string;
  prevMonthKey: string;
  reserveMonthly: number;
  reserveAnnual: number;
  reserveBreakdown: ReserveBreakdownItem[];
}

export function SummaryCards({
  items,
  quickExpenses,
  prevMonthItems,
  prevQuickExpenses,
  selectedMonth,
  prevMonthKey,
  reserveMonthly,
  reserveAnnual,
  reserveBreakdown,
}: SummaryCardsProps) {
  const { household, monthIncomes, isPt, tx } = useApp();
  const [showReserveDetails, setShowReserveDetails] = useState(false);
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);

  const paidItems = items.filter((i) => i.isPaid);
  const pendingItems = items.filter((i) => !i.isPaid);

  const paidTotal = paidItems.reduce((sum, i) => sum + i.effectiveAmount, 0);
  const pendingTotal = pendingItems.reduce((sum, i) => sum + i.effectiveAmount, 0);
  const billsTotal = paidTotal + pendingTotal;
  const quickTotal = quickExpenses.reduce((sum, e) => sum + e.amount, 0);
  const totalOutflow = billsTotal + quickTotal;

  // Comparação real vs mês anterior
  const prevTotalOutflow =
    prevMonthItems.reduce((sum, i) => sum + i.effectiveAmount, 0) +
    prevQuickExpenses.reduce((sum, e) => sum + e.amount, 0);
  const hasPrevComparison = prevTotalOutflow > 0;
  const deltaPct = hasPrevComparison
    ? Math.round(((totalOutflow - prevTotalOutflow) / prevTotalOutflow) * 100)
    : null;
  const prevMonthShort = MONTH_NAMES_PT[parseMonthKey(prevMonthKey).month - 1]?.slice(0, 3) ?? 'Ant';

  const progressPct =
    billsTotal > 0 ? Math.min(100, Math.round((paidTotal / billsTotal) * 100)) : 0;

  // Entradas flexíveis do mês (salário, bolsa, dinheiro do mês, extras...)
  const incomesSum = monthIncomes.reduce((sum, inc) => sum + inc.amount, 0);
  const legacyBudget = household?.monthlyBudget ?? 0;
  const availableBudget = incomesSum > 0 ? incomesSum : legacyBudget > 0 ? legacyBudget : 0;
  const hasBudget = availableBudget > 0;

  const budgetLabel =
    monthIncomes.length === 1
      ? monthIncomes[0].name
      : monthIncomes.length > 1
      ? `${monthIncomes.length} ${tx('incomes', 'entradas')}`
      : tx('Budget', 'Orçamento');

  const committedTotal = totalOutflow + reserveMonthly;
  const freeBalance = hasBudget ? availableBudget - committedTotal : 0;
  const budgetUsedPct = hasBudget
    ? Math.min(100, Math.round((committedTotal / availableBudget) * 100))
    : 0;

  // Anel SVG (Donut): proporções generosas para respiração perfeita do texto interior
  const ringPct = hasBudget ? budgetUsedPct : progressPct;
  const ringColor = hasBudget
    ? freeBalance < 0
      ? '#EF4444'
      : budgetUsedPct >= 80
      ? '#F59E0B'
      : '#0071E3'
    : '#34C759';
  const RING_R = 40;
  const RING_C = 2 * Math.PI * RING_R;
  const ringOffset = RING_C * (1 - ringPct / 100);

  // Dias restantes para cálculo de €/dia
  const daysInSelectedMonth = getDaysInMonth(selectedMonth);
  const isCurrentMonth = selectedMonth === getCurrentMonthKey();
  const todayDay = new Date().getDate();
  const remainingDays = isCurrentMonth
    ? Math.max(1, daysInSelectedMonth - todayDay + 1)
    : daysInSelectedMonth;
  const dailyAllowance = hasBudget ? freeBalance / remainingDays : 0;

  const handleHeroSpotlight = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <>
      <div className="space-y-4">
        {/* Linha 1: Hero Cockpit com Border Beam + Cursor Spotlight (7 cols) + Curva SVG (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            onMouseMove={handleHeroSpotlight}
            className="lg:col-span-7 hero-card border-beam-card spotlight-tile rounded-[26px] p-5 sm:p-6 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[#86868B]">
                    {tx('Monthly Total', 'Total do Mês')}
                  </span>
                  {deltaPct !== null && (
                    <span
                      className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                        deltaPct <= 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {deltaPct <= 0 ? (
                        <ArrowDownRight className="w-3 h-3" />
                      ) : (
                        <ArrowUpRight className="w-3 h-3" />
                      )}
                      {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`} vs {prevMonthShort}
                    </span>
                  )}
                </div>

                <div className="mt-2">
                  <AnimatedEuro
                    value={totalOutflow}
                    className="text-[36px] sm:text-[42px] font-semibold tracking-[-0.035em] text-[#1D1D1F] leading-none"
                  />
                </div>

                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIncomeModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[12px] font-medium text-[#1D1D1F] transition-colors cursor-pointer"
                  >
                    <Wallet className="w-3.5 h-3.5 text-[#0071E3]" />
                    <span className="money-sensitive">
                      {hasBudget
                        ? `${budgetLabel}: ${formatEuro(availableBudget)}`
                        : tx('Set budget / income', 'Definir orçamento / entradas')}
                    </span>
                    <Pencil className="w-3 h-3 text-[#86868B]" />
                  </button>
                </div>
              </div>

              {/* Anel Donut SVG espaçoso e respirado */}
              <div className="relative w-[96px] h-[96px] shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
                  <circle
                    cx="48"
                    cy="48"
                    r={RING_R}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5.5"
                    className="text-black/[0.07] dark:text-white/[0.1]"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={RING_R}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray={RING_C}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-700 ease-out"
                    style={{ filter: `drop-shadow(0 0 6px ${ringColor}55)` }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                  <span className="font-display text-[18px] font-semibold tracking-[-0.03em] tabular-nums text-[#1D1D1F] leading-none">
                    {ringPct}%
                  </span>
                  <span className="text-[10.5px] font-medium text-[#86868B] mt-1 leading-none">
                    {hasBudget ? tx('used', 'usado') : tx('paid', 'pagas')}
                  </span>
                </div>
              </div>
            </div>

            {/* Bloco Saldo Livre & Disponível por Dia */}
            {hasBudget && (
              <div
                className={`rounded-2xl p-3.5 border ${
                  freeBalance < 0
                    ? 'bg-red-50/70 border-red-200/70'
                    : 'bg-[#0071E3]/[0.06] border-[#0071E3]/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                      {tx('Free Monthly Balance', 'Saldo Livre do Mês')}
                    </p>
                    <p
                      className={`text-[22px] font-semibold tabular-nums money-sensitive leading-tight mt-0.5 ${
                        freeBalance < 0 ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatEuro(freeBalance)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                      {isCurrentMonth
                        ? isPt
                          ? `Próx. ${remainingDays} ${remainingDays === 1 ? 'dia' : 'dias'}`
                          : `Next ${remainingDays} ${remainingDays === 1 ? 'day' : 'days'}`
                        : tx('Daily average', 'Média diária')}
                    </p>
                    <p
                      className={`text-[16px] font-semibold tabular-nums money-sensitive mt-0.5 ${
                        freeBalance < 0 ? 'text-red-600' : 'text-[#0071E3]'
                      }`}
                    >
                      {freeBalance < 0
                        ? tx('Over budget', 'Acima do disponível')
                        : `${formatEuro(dailyAllowance)} / ${tx('day', 'dia')}`}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* 3 Blocos: Contas Pagas · Contas Pendentes · Gastos Rápidos */}
            <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-black/[0.05]">
              <div className="rounded-2xl bg-emerald-50/70 px-3 py-2.5">
                <div className="flex items-center gap-1 text-emerald-700 text-[11.5px] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tx('Paid', 'Pago')}</span>
                </div>
                <p className="text-[16px] sm:text-[18px] font-semibold text-[#1D1D1F] tabular-nums money-sensitive mt-0.5 truncate">
                  {formatEuro(paidTotal)}
                </p>
                <p className="text-[11px] text-emerald-700/80">
                  {paidItems.length}{' '}
                  {isPt ? (paidItems.length === 1 ? 'conta' : 'contas') : paidItems.length === 1 ? 'bill' : 'bills'}
                </p>
              </div>

              <div className="rounded-2xl bg-[#F5F5F7] px-3 py-2.5">
                <div className="flex items-center gap-1 text-[#6E6E73] text-[11.5px] font-medium">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tx('Pending', 'Pendente')}</span>
                </div>
                <p className="text-[16px] sm:text-[18px] font-semibold text-[#1D1D1F] tabular-nums money-sensitive mt-0.5 truncate">
                  {formatEuro(pendingTotal)}
                </p>
                <p className="text-[11px] text-[#6E6E73]">
                  {pendingItems.length}{' '}
                  {isPt
                    ? pendingItems.length === 1
                      ? 'conta'
                      : 'contas'
                    : pendingItems.length === 1
                    ? 'bill'
                    : 'bills'}
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50/70 px-3 py-2.5">
                <div className="flex items-center gap-1 text-amber-700 text-[11.5px] font-medium">
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tx('Quick', 'Rápidos')}</span>
                </div>
                <p className="text-[16px] sm:text-[18px] font-semibold text-[#1D1D1F] tabular-nums money-sensitive mt-0.5 truncate">
                  {formatEuro(quickTotal)}
                </p>
                <p className="text-[11px] text-amber-700/80">
                  {quickExpenses.length}{' '}
                  {isPt
                    ? quickExpenses.length === 1
                      ? 'registo'
                      : 'registos'
                    : quickExpenses.length === 1
                    ? 'entry'
                    : 'entries'}
                </p>
              </div>
            </div>
          </div>

          {/* Gráfico SVG de Ritmo de Gastos */}
          <SpendingPaceChart
            selectedMonth={selectedMonth}
            prevMonthKey={prevMonthKey}
            items={items}
            quickExpenses={quickExpenses}
            prevMonthItems={prevMonthItems}
            prevQuickExpenses={prevQuickExpenses}
            availableBudget={availableBudget}
          />
        </div>

        {/* Barra compacta do Fundo de Manobra (expansível quando existem despesas anuais/não-mensais) */}
        {reserveBreakdown.length > 0 && (
          <div className="apple-card rounded-[22px] px-4 py-3 sm:px-5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center shrink-0">
                  <PiggyBank className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#1D1D1F]">
                    Fundo de Manobra:{' '}
                    <span className="text-[#0071E3] tabular-nums money-sensitive">
                      {formatEuro(reserveMonthly)}/mês
                    </span>
                  </p>
                  <p className="text-[11.5px] text-[#6E6E73] truncate tabular-nums">
                    Reserva para {reserveBreakdown.length}{' '}
                    {reserveBreakdown.length === 1 ? 'despesa não-mensal' : 'despesas não-mensais'}{' '}
                    (<span className="money-sensitive">{formatEuro(reserveAnnual)}/ano</span>)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowReserveDetails((v) => !v)}
                className="text-[12.5px] font-medium text-[#0071E3] hover:text-[#0077ED] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{showReserveDetails ? 'Ocultar' : 'Ver detalhe'}</span>
                {showReserveDetails ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>

            {showReserveDetails && (
              <div className="mt-3 pt-3 border-t border-black/[0.05] grid grid-cols-1 sm:grid-cols-2 gap-2 animate-fade-in">
                {reserveBreakdown.map(({ bill, category, divisor, monthlyReserve }) => (
                  <div
                    key={bill.id}
                    className="flex items-center justify-between gap-2 text-[12.5px] bg-[#F5F5F7] rounded-xl px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <BrandAvatar
                        billName={bill.name}
                        categoryIcon={category?.icon}
                        categoryColor={category?.color}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-[#1D1D1F] truncate">{bill.name}</p>
                        <p className="text-[11px] text-[#6E6E73]">
                          {FREQUENCY_LABELS[bill.frequency]} (
                          <span className="money-sensitive">{formatEuro(bill.amount)}</span> ÷{' '}
                          {divisor})
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold text-[#1D1D1F] tabular-nums money-sensitive shrink-0">
                      {formatEuro(monthlyReserve)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <IncomeManagerModal open={incomeModalOpen} onClose={() => setIncomeModalOpen(false)} />
    </>
  );
}
