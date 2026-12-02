import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Loader2,
  PiggyBank,
  Tv,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro } from '../../lib/format';
import type { Category, MonthlyBillItem, QuickExpense, SavingsGoal } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';
import { CategoryIcon } from '../ui/Icon';

interface DashboardBentoInsightsProps {
  items: MonthlyBillItem[];
  quickExpenses: QuickExpense[];
  categories: Category[];
  savingsGoals: SavingsGoal[];
  monthKey: string;
  onRequestVariablePay: (item: MonthlyBillItem) => void;
  onJumpToAnalytics: () => void;
  onJumpToSavings: () => void;
}

const KNOWN_SUBSCRIPTION_KEYWORDS = [
  'netflix',
  'spotify',
  'disney',
  'prime',
  'amazon',
  'hbo',
  'max',
  'apple',
  'icloud',
  'youtube',
  'gemini',
  'chatgpt',
  'openai',
  'claude',
  'google one',
  'playstation',
  'ps plus',
  'xbox',
  'nintendo',
  'adobe',
  'canva',
  'dropbox',
  'microsoft 365',
  'office',
  'strava',
  'crunchyroll',
  'dazn',
  'sport tv',
  'eleven',
  'patreon',
  'subscric',
];

function normalizeStr(v: string): string {
  return v
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function DashboardBentoInsights({
  items,
  quickExpenses,
  categories,
  savingsGoals,
  monthKey,
  onRequestVariablePay,
  onJumpToAnalytics,
  onJumpToSavings,
}: DashboardBentoInsightsProps) {
  const { household, user, activeWriteScope, isPt, tx, repo, showToast } = useApp();
  const [payingId, setPayingId] = useState<string | null>(null);

  // 1. Próximos 7 dias / Contas em atraso (ou próximas pendentes)
  const upcomingBills = useMemo(() => {
    const unpaid = items.filter((i) => !i.isPaid && i.bill.isActive);
    const urgent = unpaid.filter((i) => i.alertLevel === 'overdue' || i.daysUntilDue <= 7);
    const list = urgent.length > 0 ? urgent : unpaid;
    return list
      .sort((a, b) => a.daysUntilDue - b.daysUntilDue)
      .slice(0, 3);
  }, [items]);

  // 2. Radar de Subscrições (mensal vs custo anual real)
  const subscriptions = useMemo(() => {
    const subCatIds = new Set(
      categories
        .filter((c) => normalizeStr(c.name).includes('subscric'))
        .map((c) => c.id)
    );

    const matched = items.filter((item) => {
      if (!item.bill.isActive) return false;
      if (subCatIds.has(item.bill.categoryId)) return true;
      const n = normalizeStr(item.bill.name);
      return KNOWN_SUBSCRIPTION_KEYWORDS.some((kw) => n.includes(kw));
    });

    const monthlyTotal = matched.reduce((sum, i) => {
      if (i.bill.frequency === 'annual') return sum + i.effectiveAmount / 12;
      if (i.bill.frequency === 'quarterly') return sum + i.effectiveAmount / 3;
      if (i.bill.frequency === 'bimonthly') return sum + i.effectiveAmount / 2;
      return sum + i.effectiveAmount;
    }, 0);

    return {
      list: matched,
      monthlyTotal,
      annualTotal: monthlyTotal * 12,
    };
  }, [items, categories]);

  // 3. Top 3 Categorias / Gastos do Mês + Resumo Mealheiros
  const topThree = useMemo(() => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const bucket = new Map<
      string,
      { key: string; label: string; color: string; icon: string; amount: number }
    >();

    for (const item of items) {
      if (item.effectiveAmount <= 0) continue;
      const cat = item.category;
      const key = cat ? `cat:${cat.id}` : 'cat:other';
      const cur = bucket.get(key);
      if (cur) cur.amount += item.effectiveAmount;
      else
        bucket.set(key, {
          key,
          label: cat?.name ?? 'Outras contas',
          color: cat?.color ?? '#64748B',
          icon: cat?.icon ?? 'Tag',
          amount: item.effectiveAmount,
        });
    }

    for (const exp of quickExpenses) {
      if (exp.amount <= 0) continue;
      const cat = exp.categoryId ? catMap.get(exp.categoryId) : undefined;
      const key = cat ? `cat:${cat.id}` : `q:${exp.templateId || exp.name.toLowerCase()}`;
      const cur = bucket.get(key);
      if (cur) cur.amount += exp.amount;
      else
        bucket.set(key, {
          key,
          label: cat ? cat.name : exp.name,
          color: cat ? cat.color : exp.color,
          icon: cat ? cat.icon : exp.icon,
          amount: exp.amount,
        });
    }

    const sorted = Array.from(bucket.values()).sort((a, b) => b.amount - a.amount);
    const total = sorted.reduce((s, x) => s + x.amount, 0);
    return {
      slices: sorted.slice(0, 3),
      total,
    };
  }, [items, quickExpenses, categories]);

  const savingsSummary = useMemo(() => {
    const saved = savingsGoals.reduce((s, g) => s + g.currentAmount, 0);
    const target = savingsGoals.reduce((s, g) => s + g.targetAmount, 0);
    const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
    return { saved, target, pct, count: savingsGoals.length };
  }, [savingsGoals]);

  const handleQuickPay = async (item: MonthlyBillItem) => {
    if (!household || !user || payingId) return;
    if (item.bill.isVariable) {
      onRequestVariablePay(item);
      return;
    }
    setPayingId(item.bill.id);
    try {
      await repo.markBillPaid(household.id, activeWriteScope, {
        bill: item.bill,
        monthKey,
        amountPaid: item.bill.amount,
        user,
        existingPayment: item.payment,
      });
      showToast(`${item.bill.name} marcada como paga!`);
    } catch (err) {
      console.error(err);
      showToast('Não foi possível marcar como paga.', 'error');
    } finally {
      setPayingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* CARTÃO 1: Próximos Vencimentos (1 toque para pagar) */}
      <div className="apple-card rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
            <h3 className="text-[14px] font-semibold text-[#1D1D1F]">
              {tx('Upcoming Bills', 'Próximas Contas')}
            </h3>
          </div>
          {upcomingBills.length > 0 && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F5F5F7] text-[#6E6E73] tabular-nums">
              {upcomingBills.length}
            </span>
          )}
        </div>

        {upcomingBills.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-3 gap-1">
            <CheckCircle2 className="w-7 h-7 text-emerald-500" />
            <p className="text-[13.5px] font-semibold text-[#1D1D1F]">
              {tx('All clear!', 'Tudo tranquilo!')}
            </p>
            <p className="text-[11.5px] text-[#6E6E73]">
              {tx('No unpaid bills this month.', 'Sem contas por pagar neste mês.')}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {upcomingBills.map((item) => {
              const isOverdue = item.alertLevel === 'overdue';
              const dueText = item.bill.isDirectDebit
                ? isOverdue
                  ? isPt
                    ? `Confirmar débito (dia ${item.dueDayClamped})`
                    : `Confirm debit (day ${item.dueDayClamped})`
                  : item.daysUntilDue === 0
                  ? tx('Debits today', 'Debitada hoje')
                  : item.daysUntilDue === 1
                  ? tx('Debits tomorrow', 'Debitada amanhã')
                  : isPt
                  ? `Debitada dia ${item.dueDayClamped}`
                  : `Debits day ${item.dueDayClamped}`
                : isOverdue
                ? isPt
                  ? `Atraso ${Math.abs(item.daysUntilDue)}d`
                  : `Overdue ${Math.abs(item.daysUntilDue)}d`
                : item.daysUntilDue === 0
                ? tx('Today', 'Hoje')
                : item.daysUntilDue === 1
                ? tx('Tomorrow', 'Amanhã')
                : isPt
                ? `Dia ${item.dueDayClamped}`
                : `Day ${item.dueDayClamped}`;
              const busy = payingId === item.bill.id;

              return (
                <div
                  key={item.bill.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-2xl bg-[#F5F5F7]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <BrandAvatar
                      billName={item.bill.name}
                      categoryIcon={item.category?.icon}
                      categoryColor={item.category?.color}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[#1D1D1F] truncate leading-tight">
                        {item.bill.name}
                      </p>
                      <p
                        className={`text-[11px] font-medium ${
                          isOverdue ? 'text-red-600' : 'text-[#6E6E73]'
                        }`}
                      >
                        {dueText}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[12.5px] font-semibold text-[#1D1D1F] tabular-nums money-sensitive">
                      {formatEuro(item.effectiveAmount)}
                    </span>
                    <button
                      type="button"
                      disabled={Boolean(payingId)}
                      onClick={() => handleQuickPay(item)}
                      title={`Marcar ${item.bill.name} como paga`}
                      aria-label={`Marcar ${item.bill.name} como paga`}
                      className="w-7 h-7 rounded-full bg-white hover:bg-emerald-500 hover:text-white text-emerald-600 border border-black/8 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CARTÃO 2: Radar de Subscrições (Custo Mensal vs Anual) */}
      <div className="apple-card rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-pink-500/12 text-pink-500 flex items-center justify-center shrink-0">
              <Tv className="w-4 h-4" />
            </div>
            <h3 className="text-[14px] font-semibold text-[#1D1D1F]">
              {tx('Subscriptions', 'Radar de Subscrições')}
            </h3>
          </div>
          {subscriptions.list.length > 0 && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-pink-500/10 text-pink-500 tabular-nums">
              {subscriptions.list.length}{' '}
              {isPt
                ? subscriptions.list.length === 1
                  ? 'ativa'
                  : 'ativas'
                : 'active'}
            </span>
          )}
        </div>

        {subscriptions.list.length === 0 ? (
          <div className="flex-1 flex flex-col justify-center gap-1 py-2">
            <p className="text-[13px] font-semibold text-[#1D1D1F]">
              {tx('No subscriptions detected', 'Sem subscrições detetadas')}
            </p>
            <p className="text-[11.5px] text-[#6E6E73] leading-relaxed">
              {tx(
                'Add Netflix, Spotify, Gemini or iCloud to see your real annual cost.',
                'Adiciona Netflix, Spotify, Gemini ou iCloud para veres o impacto anual real.'
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums money-sensitive leading-none">
                  {formatEuro(subscriptions.monthlyTotal)}
                </span>
                <span className="text-[12px] text-[#6E6E73]">{tx('/ mo', '/ mês')}</span>
              </div>
              <p className="text-[12px] text-[#6E6E73] mt-1 tabular-nums">
                {tx('Equals', 'Equivale a')}{' '}
                <strong className="text-pink-500 font-semibold money-sensitive">
                  {formatEuro(subscriptions.annualTotal)} {tx('/ year', '/ ano')}
                </strong>
              </p>
            </div>

            {/* Stack de logos das subscrições */}
            <div className="flex items-center gap-2.5 pt-2.5 border-t border-black/[0.05] dark:border-white/[0.07]">
              <div className="flex items-center -space-x-1.5 shrink-0">
                {subscriptions.list.slice(0, 5).map((sub) => (
                  <div
                    key={sub.bill.id}
                    className="rounded-xl ring-2 ring-white dark:ring-[#1C1C1E]"
                    title={`${sub.bill.name} · ${formatEuro(sub.effectiveAmount)}`}
                  >
                    <BrandAvatar
                      billName={sub.bill.name}
                      categoryIcon={sub.category?.icon}
                      categoryColor={sub.category?.color}
                      size="sm"
                    />
                  </div>
                ))}
              </div>
              <span className="text-[12px] font-medium text-[#6E6E73] truncate min-w-0">
                {subscriptions.list.map((s) => s.bill.name).join(', ')}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* CARTÃO 3: Raio-X (Top 3 Gastos + Atalho Mealheiros) */}
      <div className="apple-card rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-[#1D1D1F]">
            {tx('Top Monthly Spending', 'Top Gastos do Mês')}
          </h3>
          <button
            type="button"
            onClick={onJumpToAnalytics}
            className="text-[11.5px] font-medium text-[#0071E3] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>{tx('View all', 'Ver tudo')}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {topThree.slices.length === 0 ? (
          <p className="text-[12px] text-[#86868B] py-2">
            {tx(
              'Once you add bills or quick expenses, your top 3 appear here.',
              'Assim que registares contas ou gastos rápidos, o top 3 aparece aqui.'
            )}
          </p>
        ) : (
          <div className="space-y-2">
            {topThree.slices.map((s) => {
              const pct = topThree.total > 0 ? Math.round((s.amount / topThree.total) * 100) : 0;
              return (
                <div key={s.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <CategoryIcon
                        name={s.icon}
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: s.color }}
                      />
                      <span className="font-medium text-[#1D1D1F] truncate">{s.label}</span>
                    </span>
                    <span className="font-semibold text-[#1D1D1F] tabular-nums money-sensitive shrink-0">
                      {formatEuro(s.amount)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#F2F2F7] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(6, pct)}%`, backgroundColor: s.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Mini-barra clicável de Mealheiros */}
        <button
          type="button"
          onClick={onJumpToSavings}
          className="w-full pt-2.5 border-t border-black/[0.05] flex items-center justify-between gap-2 text-left group cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
              <PiggyBank className="w-3.5 h-3.5" />
            </div>
            <span className="text-[12px] font-medium text-[#6E6E73] group-hover:text-[#1D1D1F] truncate">
              {savingsSummary.count > 0
                ? `${tx('Savings Goals', 'Mealheiros')} (${savingsSummary.pct}%)`
                : tx('Create savings goals', 'Criar mealheiros')}
            </span>
          </div>
          <span className="text-[12.5px] font-semibold text-emerald-700 tabular-nums money-sensitive shrink-0">
            {savingsSummary.count > 0 ? formatEuro(savingsSummary.saved) : tx('Open →', 'Abrir →')}
          </span>
        </button>
      </div>
    </div>
  );
}
