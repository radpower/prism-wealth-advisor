import { useMemo } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, TrendingDown } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro, formatMonthLabel } from '../../lib/format';
import type { MonthlyBillItem } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';

interface CashflowForecastCardProps {
  items: MonthlyBillItem[];
  selectedMonth: string;
}

interface TimelineStep {
  id: string;
  day: number;
  label: string;
  amount: number;
  balanceAfter: number;
  isDirectDebit: boolean;
  item: MonthlyBillItem;
}

export function CashflowForecastCard({ items, selectedMonth }: CashflowForecastCardProps) {
  const { bankAccounts, isPt, tx } = useApp();

  const currentTotalBalance = useMemo(
    () => bankAccounts.reduce((sum, acc) => sum + acc.balance, 0),
    [bankAccounts]
  );

  const { pendingTotal, projectedEndBalance, steps, chartPoints, minBalance } = useMemo(() => {
    const unpaid = items
      .filter((i) => !i.isPaid && i.bill.isActive && i.effectiveAmount > 0)
      .sort((a, b) => a.dueDayClamped - b.dueDayClamped);

    let running = currentTotalBalance;
    let minVal = currentTotalBalance;
    const timeline: TimelineStep[] = [];

    for (const item of unpaid) {
      running = Math.round((running - item.effectiveAmount) * 100) / 100;
      if (running < minVal) minVal = running;
      timeline.push({
        id: item.bill.id,
        day: item.dueDayClamped,
        label: item.bill.name,
        amount: item.effectiveAmount,
        balanceAfter: running,
        isDirectDebit: Boolean(item.bill.isDirectDebit),
        item,
      });
    }

    const totalPending = unpaid.reduce((s, i) => s + i.effectiveAmount, 0);
    const points = [
      { label: 'Hoje', value: currentTotalBalance },
      ...timeline.map((t) => ({ label: `Dia ${t.day}`, value: t.balanceAfter })),
    ];

    return {
      pendingTotal: totalPending,
      projectedEndBalance: running,
      steps: timeline,
      chartPoints: points,
      minBalance: minVal,
    };
  }, [items, currentTotalBalance]);

  const isTight = projectedEndBalance < 0;
  const isCaution = !isTight && currentTotalBalance > 0 && projectedEndBalance < currentTotalBalance * 0.15;

  // Curva SVG simples e nítida
  const svgPath = useMemo(() => {
    if (chartPoints.length < 2) return null;
    const W = 560;
    const H = 100;
    const padX = 12;
    const padY = 14;
    const values = chartPoints.map((p) => p.value);
    const rawMax = Math.max(...values);
    const rawMin = Math.min(...values);
    const spread = rawMax - rawMin;
    // Evita curva achatada no topo quando o saldo é alto face ao valor da próxima conta
    const padRange = spread > 0 ? Math.max(spread * 0.35, 1) : Math.max(Math.abs(rawMax) * 0.1, 1);
    const maxV = rawMax + padRange * 0.25;
    const minV = rawMin - padRange * 0.55;
    const range = Math.max(maxV - minV, 1);

    const coords = chartPoints.map((pt, idx) => {
      const x = padX + (idx / (chartPoints.length - 1)) * (W - padX * 2);
      const y = padY + ((maxV - pt.value) / range) * (H - padY * 2);
      return { x, y, ...pt };
    });

    const line = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${coords[coords.length - 1].x.toFixed(1)} ${H} L ${coords[0].x.toFixed(
      1
    )} ${H} Z`;

    return { line, area, coords, W, H };
  }, [chartPoints]);

  if (bankAccounts.length === 0) return null;

  return (
    <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0071E3]/12 text-[#0071E3] flex items-center justify-center shrink-0">
            <TrendingDown className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              {tx('Cashflow Forecast', 'Previsão de Saldo')} · {formatMonthLabel(selectedMonth)}
            </h3>
            <p className="text-[12.5px] text-[#6E6E73]">
              {tx(
                'Automatic projection of your balance after pending debits and bills',
                'Projeção automática do teu saldo após os débitos e contas ainda pendentes'
              )}
            </p>
          </div>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold ${
            isTight ? 'tint-red' : isCaution ? 'tint-amber' : 'tint-emerald'
          }`}
        >
          {isTight ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{tx('Negative balance projected', 'Saldo previsto negativo')}</span>
            </>
          ) : steps.length === 0 ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{tx('All settled this month', 'Tudo liquidado neste mês')}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{tx('Healthy projected buffer', 'Folga prevista segura')}</span>
            </>
          )}
        </div>
      </div>

      {/* 3 KPIs: Hoje -> Falta Cair -> Previsto Fim do Mês */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-2xl surface-tile p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
            {tx('Current Balance (Cards + Cash)', 'Saldo Atual (Cartões + Carteira)')}
          </p>
          <p className="text-[20px] font-bold text-[#1D1D1F] tabular-nums money-sensitive mt-0.5">
            {formatEuro(currentTotalBalance)}
          </p>
        </div>

        <div className="rounded-2xl surface-tile p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
            {tx('Pending Debits', 'Falta Cair')} ({steps.length}{' '}
            {isPt ? (steps.length === 1 ? 'conta' : 'contas') : steps.length === 1 ? 'bill' : 'bills'})
          </p>
          <p className="text-[20px] font-bold text-amber-500 tabular-nums money-sensitive mt-0.5">
            -{formatEuro(pendingTotal)}
          </p>
        </div>

        <div className="rounded-2xl surface-tile p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B] inline-flex items-center gap-1">
            <span>{tx('Projected Month-End', 'Previsto Fim do Mês')}</span>
            <ArrowRight className="w-3 h-3" />
          </p>
          <p
            className={`text-[20px] font-bold tabular-nums money-sensitive mt-0.5 ${
              isTight ? 'text-red-500' : 'text-emerald-500'
            }`}
          >
            {formatEuro(projectedEndBalance)}
          </p>
        </div>
      </div>

      {/* Curva de Projeção SVG */}
      {svgPath && (
        <div className="rounded-2xl surface-tile p-3.5 space-y-2">
          <svg
            viewBox={`0 0 ${svgPath.W} ${svgPath.H}`}
            className="w-full h-24 overflow-visible"
            role="img"
            aria-label="Curva de previsão de saldo"
          >
            <defs>
              <linearGradient id="forecastGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={isTight ? '#EF4444' : '#0A84FF'} stopOpacity="0.28" />
                <stop offset="100%" stopColor={isTight ? '#EF4444' : '#0A84FF'} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={svgPath.area} fill="url(#forecastGrad)" />
            <path
              d={svgPath.line}
              fill="none"
              stroke={isTight ? '#EF4444' : '#0A84FF'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {svgPath.coords.map((pt, i) => (
              <circle
                key={`${pt.label}-${i}`}
                cx={pt.x}
                cy={pt.y}
                r={i === 0 || i === svgPath.coords.length - 1 ? 4.5 : 3}
                fill={i === svgPath.coords.length - 1 ? (isTight ? '#EF4444' : '#10B981') : '#0A84FF'}
                stroke="#0A0A0D"
                strokeWidth="1.5"
              />
            ))}
          </svg>
          <div className="flex items-center justify-between text-[11px] text-[#86868B] tabular-nums">
            <span>
              {tx('Today:', 'Hoje:')}{' '}
              <span className="money-sensitive inline-block">{formatEuro(currentTotalBalance)}</span>
            </span>
            <span>
              {tx('Projected min:', 'Mínimo previsto:')}{' '}
              <span className="money-sensitive inline-block">{formatEuro(minBalance)}</span>
            </span>
          </div>
        </div>
      )}

      {/* Linha temporal dos próximos débitos */}
      {steps.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B] px-1">
            {tx('Upcoming scheduled debits', 'Próximos débitos previstos')}
          </p>
          <div className="rounded-2xl surface-tile divide-y divide-black/[0.05] dark:divide-white/[0.06] overflow-hidden">
            {steps.slice(0, 6).map((st) => (
              <div
                key={st.id}
                className="flex items-center justify-between gap-2.5 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg surface-elevated text-[#6E6E73] tabular-nums shrink-0">
                    {tx('Day', 'Dia')} {st.day}
                  </span>
                  <BrandAvatar
                    billName={st.item.bill.name}
                    categoryIcon={st.item.category?.icon}
                    categoryColor={st.item.category?.color}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#1D1D1F] truncate">{st.label}</p>
                    <p className="text-[11px] text-[#86868B]">
                      {st.isDirectDebit
                        ? tx('Direct debit', 'Débito direto')
                        : tx('Manual payment', 'Pagamento manual')}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0 tabular-nums money-sensitive">
                  <p className="text-[13px] font-semibold text-amber-500">
                    -{formatEuro(st.amount)}
                  </p>
                  <p className="text-[11px] text-[#86868B]">
                    {tx('Balance:', 'Saldo:')} {formatEuro(st.balanceAfter)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
