import { useMemo, useState } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatEuro,
  getCurrentMonthKey,
  getDaysInMonth,
  MONTH_NAMES_EN,
  MONTH_NAMES_PT,
  parseMonthKey,
} from '../../lib/format';
import type { MonthlyBillItem, QuickExpense } from '../../types';

interface SpendingPaceChartProps {
  selectedMonth: string;
  prevMonthKey: string;
  items: MonthlyBillItem[];
  quickExpenses: QuickExpense[];
  prevMonthItems: MonthlyBillItem[];
  prevQuickExpenses: QuickExpense[];
  availableBudget: number;
}

function buildDailyCumulative(
  monthKey: string,
  items: MonthlyBillItem[],
  quickExpenses: QuickExpense[],
  daysInMonth: number
): number[] {
  const daily = new Array<number>(daysInMonth).fill(0);

  for (const item of items) {
    if (item.effectiveAmount <= 0) continue;
    let day = item.dueDayClamped;
    if (item.isPaid && item.payment?.paidAt) {
      const paidDate = new Date(item.payment.paidAt);
      const paidMk = `${paidDate.getFullYear()}-${String(paidDate.getMonth() + 1).padStart(2, '0')}`;
      if (paidMk === monthKey) {
        day = paidDate.getDate();
      }
    }
    const idx = Math.min(daysInMonth - 1, Math.max(0, day - 1));
    daily[idx] += item.effectiveAmount;
  }

  for (const exp of quickExpenses) {
    if (exp.amount <= 0) continue;
    const d = new Date(exp.spentAt);
    const day = Number.isNaN(d.getTime()) ? 1 : d.getDate();
    const idx = Math.min(daysInMonth - 1, Math.max(0, day - 1));
    daily[idx] += exp.amount;
  }

  const cumulative: number[] = [];
  let running = 0;
  for (let i = 0; i < daysInMonth; i++) {
    running += daily[i];
    cumulative.push(Number(running.toFixed(2)));
  }
  return cumulative;
}

export function SpendingPaceChart({
  selectedMonth,
  prevMonthKey,
  items,
  quickExpenses,
  prevMonthItems,
  prevQuickExpenses,
  availableBudget,
}: SpendingPaceChartProps) {
  const { lang, tx } = useApp();
  const [hoverDayIdx, setHoverDayIdx] = useState<number | null>(null);

  const daysInMonth = getDaysInMonth(selectedMonth);
  const prevDaysInMonth = getDaysInMonth(prevMonthKey);
  const currentMonthKey = getCurrentMonthKey();
  const isCurrentMonth = selectedMonth === currentMonthKey;
  const isFutureMonth = selectedMonth > currentMonthKey;
  const todayDay = Math.min(daysInMonth, new Date().getDate());
  const activeDayLimit = isCurrentMonth ? todayDay : daysInMonth;

  const monthNames = lang === 'en' ? MONTH_NAMES_EN : MONTH_NAMES_PT;
  const prevMonthShortName = monthNames[parseMonthKey(prevMonthKey).month - 1]?.slice(0, 3) ?? tx('Prev', 'Ant');

  const {
    currentSeries,
    prevSeries,
    maxY,
    currentSoFar,
    dailyAvg,
    projectedEnd,
    hasPrevData,
    paceStatus,
  } = useMemo(() => {
    const fullCurrent = buildDailyCumulative(selectedMonth, items, quickExpenses, daysInMonth);
    const currentSlice = isFutureMonth ? fullCurrent : fullCurrent.slice(0, activeDayLimit);

    const fullPrev = buildDailyCumulative(
      prevMonthKey,
      prevMonthItems,
      prevQuickExpenses,
      prevDaysInMonth
    );
    const prevTotal = fullPrev[fullPrev.length - 1] ?? 0;
    const prevHasData = prevTotal > 0;

    // Normalizar mês anterior para o mesmo número de dias para sobrepor no gráfico
    const normalizedPrev = Array.from({ length: daysInMonth }, (_, i) => {
      const mapped = Math.min(prevDaysInMonth - 1, i);
      return fullPrev[mapped] ?? 0;
    });

    const curMax = Math.max(...currentSlice, 0);
    const prevMax = prevHasData ? Math.max(...normalizedPrev, 0) : 0;
    const budgetMax = availableBudget > 0 ? availableBudget : 0;
    const yMax = Math.max(curMax, prevMax, budgetMax, 10) * 1.12;

    const soFar = currentSlice[currentSlice.length - 1] ?? 0;
    const avg = activeDayLimit > 0 ? soFar / activeDayLimit : 0;
    const projected = isCurrentMonth ? avg * daysInMonth : fullCurrent[daysInMonth - 1] ?? 0;

    let status: 'good' | 'warn' | 'neutral' = 'neutral';
    if (availableBudget > 0) {
      const idealToday = (availableBudget / daysInMonth) * activeDayLimit;
      status = soFar <= idealToday * 1.05 ? 'good' : 'warn';
    } else if (prevHasData) {
      const prevAtSameDay = normalizedPrev[Math.min(daysInMonth - 1, activeDayLimit - 1)] ?? 0;
      if (prevAtSameDay > 0) {
        status = soFar <= prevAtSameDay ? 'good' : 'warn';
      }
    }

    return {
      currentSeries: currentSlice,
      prevSeries: normalizedPrev,
      maxY: yMax,
      currentSoFar: soFar,
      dailyAvg: avg,
      projectedEnd: projected,
      hasPrevData: prevHasData,
      paceStatus: status,
    };
  }, [
    selectedMonth,
    prevMonthKey,
    items,
    quickExpenses,
    prevMonthItems,
    prevQuickExpenses,
    daysInMonth,
    prevDaysInMonth,
    activeDayLimit,
    isCurrentMonth,
    isFutureMonth,
    availableBudget,
  ]);

  // Geometria SVG limpa (viewBox 320x124)
  const W = 320;
  const H = 124;
  const PAD_X = 8;
  const PAD_TOP = 10;
  const PAD_BOTTOM = 16;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_TOP - PAD_BOTTOM;

  const xForDay = (dayIdx: number) =>
    PAD_X + (daysInMonth > 1 ? (dayIdx / (daysInMonth - 1)) * plotW : 0);
  const yForVal = (val: number) =>
    PAD_TOP + plotH - Math.min(1, Math.max(0, val / maxY)) * plotH;

  const currentLinePoints = currentSeries
    .map((v, i) => `${xForDay(i).toFixed(1)},${yForVal(v).toFixed(1)}`)
    .join(' ');

  const currentAreaPath =
    currentSeries.length > 0
      ? `M ${xForDay(0).toFixed(1)},${(PAD_TOP + plotH).toFixed(1)} ` +
        currentSeries
          .map((v, i) => `L ${xForDay(i).toFixed(1)},${yForVal(v).toFixed(1)}`)
          .join(' ') +
        ` L ${xForDay(currentSeries.length - 1).toFixed(1)},${(PAD_TOP + plotH).toFixed(1)} Z`
      : '';

  const prevLinePoints = hasPrevData
    ? prevSeries
        .map((v, i) => `${xForDay(i).toFixed(1)},${yForVal(v).toFixed(1)}`)
        .join(' ')
    : '';

  const lastIdx = Math.max(0, currentSeries.length - 1);
  const inspectedIdx =
    hoverDayIdx !== null ? Math.min(lastIdx, Math.max(0, hoverDayIdx)) : lastIdx;
  const inspectedVal = currentSeries[inspectedIdx] ?? 0;

  const strokeColor =
    paceStatus === 'warn' ? '#F59E0B' : paceStatus === 'good' ? '#34C759' : '#0071E3';

  return (
    <div className="lg:col-span-5 apple-card rounded-[26px] p-5 sm:p-6 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[#86868B]">
            {tx('Spending Pace', 'Ritmo de Gastos')}
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums money-sensitive leading-none">
              {formatEuro(inspectedVal)}
            </span>
            <span className="text-[11.5px] font-medium text-[#6E6E73]">
              {hoverDayIdx !== null
                ? tx(`by day ${inspectedIdx + 1}`, `até dia ${inspectedIdx + 1}`)
                : isCurrentMonth
                ? tx(`to date (day ${todayDay})`, `até hoje (dia ${todayDay})`)
                : tx('cumulative total', 'total acumulado')}
            </span>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${
            paceStatus === 'warn'
              ? 'bg-amber-50 text-amber-800'
              : paceStatus === 'good'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-[#F5F5F7] text-[#6E6E73]'
          }`}
        >
          {paceStatus === 'warn' ? (
            <>
              <TrendingUp className="w-3 h-3" />
              {tx('Above pace', 'Acima do ritmo')}
            </>
          ) : paceStatus === 'good' ? (
            <>
              <TrendingDown className="w-3 h-3" />
              {tx('On pace', 'Dentro do ritmo')}
            </>
          ) : (
            <span>{tx('Monthly trend', 'Evolução mensal')}</span>
          )}
        </span>
      </div>

      {/* Gráfico SVG interativo */}
      <div
        className="relative w-full select-none"
        onMouseLeave={() => setHoverDayIdx(null)}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-[132px] overflow-visible"
          role="img"
          aria-label="Gráfico de evolução de gastos no mês"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / rect.width;
            const day = Math.round(relX * (daysInMonth - 1));
            setHoverDayIdx(Math.min(lastIdx, Math.max(0, day)));
          }}
        >
          <defs>
            <linearGradient id="paceAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.26" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Linhas horizontais subtis */}
          <line
            x1={PAD_X}
            y1={PAD_TOP}
            x2={W - PAD_X}
            y2={PAD_TOP}
            stroke="currentColor"
            className="text-black/[0.06] dark:text-white/[0.08]"
            strokeDasharray="2 4"
          />
          <line
            x1={PAD_X}
            y1={PAD_TOP + plotH / 2}
            x2={W - PAD_X}
            y2={PAD_TOP + plotH / 2}
            stroke="currentColor"
            className="text-black/[0.06] dark:text-white/[0.08]"
            strokeDasharray="2 4"
          />
          <line
            x1={PAD_X}
            y1={PAD_TOP + plotH}
            x2={W - PAD_X}
            y2={PAD_TOP + plotH}
            stroke="currentColor"
            className="text-black/[0.08] dark:text-white/[0.1]"
          />

          {/* Linha de ritmo ideal do orçamento (se definido) */}
          {availableBudget > 0 && (
            <line
              x1={xForDay(0)}
              y1={yForVal(0)}
              x2={xForDay(daysInMonth - 1)}
              y2={yForVal(availableBudget)}
              stroke="#0071E3"
              strokeOpacity="0.35"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          )}

          {/* Curva do mês anterior (se existir) */}
          {hasPrevData && (
            <polyline
              fill="none"
              stroke="currentColor"
              className="text-black/20 dark:text-white/25"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={prevLinePoints}
            />
          )}

          {/* Área preenchida do mês atual */}
          {currentAreaPath && <path d={currentAreaPath} fill="url(#paceAreaGrad)" />}

          {/* Linha principal do mês atual */}
          {currentLinePoints && (
            <polyline
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={currentLinePoints}
            />
          )}

          {/* Ponto ativo com halo */}
          {currentSeries.length > 0 && (
            <>
              <circle
                cx={xForDay(inspectedIdx)}
                cy={yForVal(inspectedVal)}
                r="6.5"
                fill={strokeColor}
                fillOpacity="0.2"
              />
              <circle
                cx={xForDay(inspectedIdx)}
                cy={yForVal(inspectedVal)}
                r="3.5"
                fill={strokeColor}
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </>
          )}

          {/* Etiquetas do eixo X */}
          <text
            x={PAD_X}
            y={H - 2}
            className="fill-[#86868B] text-[9.5px] font-medium"
          >
            {tx('Day 1', 'Dia 1')}
          </text>
          <text
            x={W / 2}
            y={H - 2}
            textAnchor="middle"
            className="fill-[#86868B] text-[9.5px] font-medium"
          >
            {tx('Day 15', 'Dia 15')}
          </text>
          <text
            x={W - PAD_X}
            y={H - 2}
            textAnchor="end"
            className="fill-[#86868B] text-[9.5px] font-medium"
          >
            {tx(`Day ${daysInMonth}`, `Dia ${daysInMonth}`)}
          </text>
        </svg>
      </div>

      {/* Rodapé com métricas e legenda */}
      <div className="pt-2.5 border-t border-black/[0.05] flex items-center justify-between gap-2 text-[11.5px] text-[#6E6E73] flex-wrap">
        <div className="flex items-center gap-3 tabular-nums">
          <span>
            {tx('Avg:', 'Média:')}{' '}
            <strong className="text-[#1D1D1F] money-sensitive">
              {formatEuro(dailyAvg)}{tx('/day', '/dia')}
            </strong>
          </span>
          {isCurrentMonth && currentSoFar > 0 && (
            <span>
              {tx('Projected:', 'Projeção:')}{' '}
              <strong className="text-[#1D1D1F] money-sensitive">
                {formatEuro(projectedEnd)}
              </strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 text-[11px]">
          {availableBudget > 0 && (
            <span className="inline-flex items-center gap-1">
              <span className="w-3 border-t-2 border-dashed border-[#0071E3]/60 inline-block" />
              <span>Ideal</span>
            </span>
          )}
          {hasPrevData && (
            <span className="inline-flex items-center gap-1">
              <span className="w-3 border-t-2 border-dashed border-black/30 dark:border-white/35 inline-block" />
              <span>{prevMonthShortName}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
