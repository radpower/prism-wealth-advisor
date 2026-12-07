import { useMemo, useState } from 'react';
import { Calculator, Sparkles, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro } from '../../lib/format';

interface CompoundDcaCardProps {
  initialPortfolioEur: number;
}

export function CompoundDcaCard({ initialPortfolioEur }: CompoundDcaCardProps) {
  const { tx } = useApp();
  const [monthlyContribution, setMonthlyContribution] = useState(250);
  const [annualReturnPct, setAnnualReturnPct] = useState(8);
  const [years, setYears] = useState(15);

  const projection = useMemo(() => {
    const rMonthly = annualReturnPct / 100 / 12;
    const points: Array<{ year: number; invested: number; total: number }> = [];
    let balance = Math.max(0, initialPortfolioEur);
    let invested = Math.max(0, initialPortfolioEur);

    points.push({ year: 0, invested, total: balance });
    for (let y = 1; y <= years; y++) {
      for (let m = 0; m < 12; m++) {
        balance = balance * (1 + rMonthly) + monthlyContribution;
        invested += monthlyContribution;
      }
      points.push({ year: y, invested, total: balance });
    }

    const last = points[points.length - 1];
    return {
      points,
      finalTotal: last.total,
      finalInvested: last.invested,
      compoundGain: Math.max(0, last.total - last.invested),
    };
  }, [initialPortfolioEur, monthlyContribution, annualReturnPct, years]);

  // Gera path SVG suave (viewBox 0 0 360 110)
  const svgPaths = useMemo(() => {
    const W = 360;
    const H = 104;
    const padX = 6;
    const padY = 8;
    const maxVal = Math.max(1, projection.finalTotal);
    const n = projection.points.length - 1;

    const toX = (i: number) => padX + (i / Math.max(1, n)) * (W - padX * 2);
    const toY = (v: number) => H - padY - (v / maxVal) * (H - padY * 2);

    const totalLine = projection.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.total).toFixed(1)}`)
      .join(' ');
    const totalArea = `${totalLine} L ${toX(n).toFixed(1)} ${H - padY} L ${toX(0).toFixed(1)} ${
      H - padY
    } Z`;
    const investedLine = projection.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.invested).toFixed(1)}`)
      .join(' ');

    return { totalLine, totalArea, investedLine };
  }, [projection]);

  return (
    <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl tint-indigo flex items-center justify-center">
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-[15.5px] font-bold text-[#1D1D1F] leading-tight">
              {tx('DCA & Compound Growth Simulator', 'Simulador DCA & Juros Compostos')}
            </h3>
            <p className="text-[12px] text-[#86868B]">
              {tx(
                'Plan your monthly investing strategy starting from your current portfolio.',
                'Planeia o teu reforço mensal a partir da tua carteira atual.'
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full tint-emerald text-[11.5px] font-bold tabular-nums self-start sm:self-auto">
          <Sparkles className="w-3.5 h-3.5" />
          <span className="money-sensitive">
            +{formatEuro(projection.compoundGain)} {tx('in gains', 'em juros')}
          </span>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Sliders */}
        <div className="lg:col-span-5 space-y-3.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#6E6E73]">
                {tx('Monthly DCA', 'Reforço Mensal')}
              </span>
              <span className="font-bold text-[#1D1D1F] tabular-nums">
                {formatEuro(monthlyContribution)} / {tx('mo', 'mês')}
              </span>
            </div>
            <input
              type="range"
              min={25}
              max={2000}
              step={25}
              value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(Number(e.target.value))}
              className="w-full accent-[#0071E3] cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#6E6E73]">
                {tx('Expected Annual Return', 'Retorno Anual Esperado')}
              </span>
              <span className="font-bold text-[#1D1D1F] tabular-nums">{annualReturnPct}%</span>
            </div>
            <input
              type="range"
              min={2}
              max={15}
              step={0.5}
              value={annualReturnPct}
              onChange={(e) => setAnnualReturnPct(Number(e.target.value))}
              className="w-full accent-[#0071E3] cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#6E6E73]">
                {tx('Horizon', 'Horizonte Temporal')}
              </span>
              <span className="font-bold text-[#1D1D1F] tabular-nums">
                {years} {tx('years', 'anos')}
              </span>
            </div>
            <input
              type="range"
              min={3}
              max={35}
              step={1}
              value={years}
              onChange={(e) => setYears(Number(e.target.value))}
              className="w-full accent-[#0071E3] cursor-pointer"
            />
          </div>
        </div>

        {/* Gráfico SVG + Totais */}
        <div className="lg:col-span-7 surface-panel rounded-2xl p-4 space-y-3">
          <div className="grid grid-cols-3 gap-2 text-left">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#86868B]">
                {tx(`In ${years} yrs`, `Em ${years} anos`)}
              </p>
              <p className="font-display text-[19px] sm:text-[21px] font-extrabold text-[#1D1D1F] tabular-nums money-sensitive leading-tight mt-0.5">
                {formatEuro(projection.finalTotal)}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#86868B]">
                {tx('Invested', 'Investido')}
              </p>
              <p className="text-[14.5px] font-bold text-[#6E6E73] tabular-nums money-sensitive mt-1">
                {formatEuro(projection.finalInvested)}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#86868B]">
                {tx('Compound', 'Juros')}
              </p>
              <p className="text-[14.5px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums money-sensitive mt-1 inline-flex items-center gap-0.5">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{formatEuro(projection.compoundGain)}</span>
              </p>
            </div>
          </div>

          <svg
            viewBox="0 0 360 104"
            className="w-full h-[108px] overflow-visible"
            role="img"
            aria-label={tx('Compound growth chart', 'Gráfico de juros compostos')}
          >
            <defs>
              <linearGradient id="prismDcaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <path d={svgPaths.totalArea} fill="url(#prismDcaFill)" />
            <path
              d={svgPaths.investedLine}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.35"
              strokeWidth="1.75"
              strokeDasharray="4 4"
            />
            <path
              d={svgPaths.totalLine}
              fill="none"
              stroke="#10B981"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <div className="flex items-center justify-between text-[11px] text-[#86868B]">
            <span>{tx('Today', 'Hoje')}</span>
            <span className="inline-flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-emerald-500 rounded-full" />
                {tx('Projected Value', 'Valor Projetado')}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-current opacity-40 rounded-full" />
                {tx('Capital Invested', 'Capital Investido')}
              </span>
            </span>
            <span>+{years}a</span>
          </div>
        </div>
      </div>
    </section>
  );
}
