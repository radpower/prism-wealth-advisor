import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatEuro,
  MONTH_NAMES_PT,
  parseMonthKey,
  shiftMonthKey,
} from '../../lib/format';
import type { MonthlyBillItem, Payment, QuickExpense } from '../../types';

interface TrendsAndAnomaliesCardProps {
  items: MonthlyBillItem[];
  quickExpenses: QuickExpense[];
  selectedMonth: string;
}

interface MonthBar {
  monthKey: string;
  shortLabel: string;
  bills: number;
  quick: number;
  total: number;
}

interface AnomalyAlert {
  id: string;
  kind: 'spike' | 'duplicate';
  title: string;
  detail: string;
  severity: 'amber' | 'red';
}

export function TrendsAndAnomaliesCard({
  items,
  quickExpenses,
  selectedMonth,
}: TrendsAndAnomaliesCardProps) {
  const { household, activeWriteScope, repo, privacyMode, tx } = useApp();
  const [historyPayments, setHistoryPayments] = useState<Payment[]>([]);
  const [historyQuick, setHistoryQuick] = useState<QuickExpense[]>([]);
  const [loading, setLoading] = useState(true);

  const monthKeys = useMemo(() => {
    const keys: string[] = [];
    for (let offset = -5; offset <= 0; offset++) {
      keys.push(shiftMonthKey(selectedMonth, offset));
    }
    return keys;
  }, [selectedMonth]);

  useEffect(() => {
    if (!household?.id) return;
    let cancelled = false;
    setLoading(true);

    const years = Array.from(new Set(monthKeys.map((mk) => parseMonthKey(mk).year)));
    Promise.all([
      Promise.all(years.map((y) => repo.getYearPayments(household.id, activeWriteScope, y))),
      Promise.all(years.map((y) => repo.getYearQuickExpenses(household.id, y))),
    ])
      .then(([payGroups, quickGroups]) => {
        if (cancelled) return;
        setHistoryPayments(payGroups.flat());
        setHistoryQuick(quickGroups.flat());
      })
      .catch((err) => console.error('Erro histórico 6 meses:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [household?.id, activeWriteScope, monthKeys, repo]);

  const { bars, maxBarTotal, vsAvgPct, prevAvg } = useMemo(() => {
    const payByMonth = new Map<string, number>();
    for (const p of historyPayments) {
      if (p.status !== 'paid') continue;
      payByMonth.set(p.monthKey, (payByMonth.get(p.monthKey) ?? 0) + p.amountPaid);
    }

    const quickByMonth = new Map<string, number>();
    for (const q of historyQuick) {
      quickByMonth.set(q.monthKey, (quickByMonth.get(q.monthKey) ?? 0) + q.amount);
    }

    const curBillsLive = items.reduce((s, i) => s + i.effectiveAmount, 0);
    const curQuickLive = quickExpenses.reduce((s, q) => s + q.amount, 0);

    const list: MonthBar[] = monthKeys.map((mk) => {
      const { month } = parseMonthKey(mk);
      const isSelected = mk === selectedMonth;
      const billsVal = isSelected ? curBillsLive : payByMonth.get(mk) ?? 0;
      const quickVal = isSelected ? curQuickLive : quickByMonth.get(mk) ?? 0;
      return {
        monthKey: mk,
        shortLabel: MONTH_NAMES_PT[month - 1]?.slice(0, 3) ?? mk.slice(5),
        bills: billsVal,
        quick: quickVal,
        total: billsVal + quickVal,
      };
    });

    const maxVal = Math.max(...list.map((b) => b.total), 1);
    const prevNonZero = list.slice(0, -1).filter((b) => b.total > 0);
    const avg =
      prevNonZero.length > 0
        ? prevNonZero.reduce((s, b) => s + b.total, 0) / prevNonZero.length
        : 0;
    const currentTotal = list[list.length - 1]?.total ?? 0;
    const deltaPct = avg > 0 ? Math.round(((currentTotal - avg) / avg) * 100) : null;

    return {
      bars: list,
      maxBarTotal: maxVal,
      vsAvgPct: deltaPct,
      prevAvg: avg,
    };
  }, [historyPayments, historyQuick, monthKeys, selectedMonth, items, quickExpenses]);

  // #8 Detetor inteligente de subidas em contas variáveis + possíveis duplicados no mês
  const anomalies = useMemo<AnomalyAlert[]>(() => {
    const alerts: AnomalyAlert[] = [];

    // 1. Subidas anómalas em contas variáveis (>= +18% acima da média anterior)
    for (const item of items) {
      if (!item.bill.isVariable || item.effectiveAmount <= 0) continue;
      const prevPays = historyPayments.filter(
        (p) =>
          p.billId === item.bill.id &&
          p.status === 'paid' &&
          p.monthKey !== selectedMonth &&
          p.amountPaid > 0
      );
      if (prevPays.length === 0) continue;
      const avg = prevPays.reduce((s, p) => s + p.amountPaid, 0) / prevPays.length;
      if (avg <= 0) continue;
      const pctDiff = Math.round(((item.effectiveAmount - avg) / avg) * 100);
      if (pctDiff >= 18 && item.effectiveAmount - avg >= 3) {
        alerts.push({
          id: `spike-${item.bill.id}`,
          kind: 'spike',
          title: `${item.bill.name} subiu +${pctDiff}%`,
          detail: `Este mês: ${formatEuro(item.effectiveAmount)} vs média anterior de ${formatEuro(
            avg
          )}.`,
          severity: pctDiff >= 35 ? 'red' : 'amber',
        });
      }
    }

    // 2. Possíveis gastos rápidos duplicados (mesmo valor + mesmo dia)
    const seen = new Map<string, QuickExpense>();
    const reportedDup = new Set<string>();
    for (const exp of quickExpenses) {
      const day = exp.spentAt.slice(0, 10);
      const key = `${day}::${Math.round(exp.amount * 100)}`;
      const existing = seen.get(key);
      if (existing && !reportedDup.has(key)) {
        reportedDup.add(key);
        alerts.push({
          id: `dup-${exp.id}`,
          kind: 'duplicate',
          title: `Possível duplicado: ${exp.name} (${formatEuro(exp.amount)})`,
          detail: `Encontrados 2 registos iguais de ${formatEuro(exp.amount)} no dia ${day
            .split('-')
            .reverse()
            .join('/')}. Verifica no Extrato.`,
          severity: 'amber',
        });
      } else {
        seen.set(key, exp);
      }
    }

    return alerts;
  }, [items, historyPayments, selectedMonth, quickExpenses]);

  return (
    <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-5">
      {/* Cabeçalho Evolução 6 Meses */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
            {vsAvgPct !== null && vsAvgPct <= 0 ? (
              <TrendingDown className="w-5 h-5 text-emerald-500" />
            ) : (
              <TrendingUp className="w-5 h-5" />
            )}
          </div>
          <div>
            <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              {tx('6-Month Spending Trend', 'Tendência dos Últimos 6 Meses')}
            </h3>
            <p className="text-[12.5px] text-[#6E6E73]">
              {tx(
                'Monthly evolution comparing Fixed Bills vs Quick Expenses',
                'Evolução comparada entre Contas Fixas e Gastos Rápidos'
              )}
            </p>
          </div>
        </div>

        {vsAvgPct !== null && (
          <span
            className={`px-3 py-1 rounded-full text-[12px] font-semibold tabular-nums ${
              vsAvgPct <= 0 ? 'tint-emerald' : vsAvgPct >= 20 ? 'tint-red' : 'tint-amber'
            }`}
          >
            {vsAvgPct > 0 ? `+${vsAvgPct}%` : `${vsAvgPct}%`} {tx('vs avg', 'vs média')} (
            <span className="money-sensitive inline-block">{formatEuro(prevAvg)}</span>)
          </span>
        )}
      </div>

      {/* Gráfico de barras 6 meses */}
      {loading ? (
        <div className="h-36 rounded-2xl skeleton-shimmer" />
      ) : (
        <div className="rounded-2xl surface-tile p-4 space-y-3">
          <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-36 pt-4">
            {bars.map((b) => {
              const isSelected = b.monthKey === selectedMonth;
              const totalPct = Math.max(b.total > 0 ? 8 : 2, Math.round((b.total / maxBarTotal) * 100));
              const quickShare = b.total > 0 ? Math.round((b.quick / b.total) * 100) : 0;

              return (
                <div
                  key={b.monthKey}
                  className="flex flex-col items-center justify-end h-full gap-1.5"
                  title={
                    privacyMode
                      ? b.shortLabel
                      : `${b.shortLabel}: ${formatEuro(b.total)} (Contas: ${formatEuro(
                          b.bills
                        )}, Rápidos: ${formatEuro(b.quick)})`
                  }
                >
                  <span className="text-[10px] font-semibold text-[#86868B] tabular-nums money-sensitive truncate max-w-full">
                    {b.total > 0 ? `${Math.round(b.total)}€` : '—'}
                  </span>
                  <div className="w-full max-w-[44px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-xl overflow-hidden flex flex-col justify-end transition-all duration-500 ${
                        isSelected ? 'ring-2 ring-[#0071E3] ring-offset-1 ring-offset-transparent' : 'opacity-80'
                      }`}
                      style={{ height: `${totalPct}%` }}
                    >
                      {quickShare > 0 && (
                        <div
                          className="w-full bg-amber-500/85"
                          style={{ height: `${quickShare}%` }}
                        />
                      )}
                      <div
                        className="w-full bg-[#0071E3]"
                        style={{ height: `${100 - quickShare}%` }}
                      />
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold uppercase ${
                      isSelected ? 'text-[#0071E3]' : 'text-[#86868B]'
                    }`}
                  >
                    {b.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-4 text-[11px] text-[#86868B] pt-1 border-t border-black/[0.05] dark:border-white/[0.06]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0071E3]" />
              {tx('Bills & Subscriptions', 'Contas & Subscrições')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/85" />
              {tx('Quick Expenses', 'Gastos Rápidos')}
            </span>
          </div>
        </div>
      )}

      {/* #8 Alertas Inteligentes de Subidas / Duplicados */}
      {anomalies.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B] px-1">
            {tx('Anomalies & Duplicates', 'Radar de Anomalias & Duplicados')}
          </p>
          {anomalies.map((al) => (
            <div
              key={al.id}
              className={`rounded-2xl px-3.5 py-2.5 flex items-start gap-2.5 ${
                al.severity === 'red' ? 'tint-red' : 'tint-amber'
              }`}
            >
              {al.kind === 'duplicate' ? (
                <Copy className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="text-[13px] font-semibold leading-snug money-sensitive">{al.title}</p>
                <p className="text-[11.5px] opacity-85 mt-0.5 money-sensitive">{al.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
