import { useMemo } from 'react';
import { BarChart3, PieChart } from 'lucide-react';
import { formatEuro } from '../../lib/format';
import type { Category, MonthlyBillItem, QuickExpense, QuickTemplate } from '../../types';
import { CategoryIcon } from '../ui/Icon';

interface SpendingBreakdownCardProps {
  items: MonthlyBillItem[];
  quickExpenses: QuickExpense[];
  quickTemplates: QuickTemplate[];
  categories: Category[];
}

interface BreakdownSlice {
  key: string;
  label: string;
  icon: string;
  color: string;
  amount: number;
  count: number;
  kind: 'bill' | 'quick' | 'mixed';
}

export function SpendingBreakdownCard({
  items,
  quickExpenses,
  quickTemplates,
  categories,
}: SpendingBreakdownCardProps) {
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const { slices, grandTotal, billsTotal, quickTotal } = useMemo(() => {
    const map = new Map<string, BreakdownSlice>();
    let billsSum = 0;
    let quickSum = 0;

    for (const item of items) {
      if (item.effectiveAmount <= 0) continue;
      billsSum += item.effectiveAmount;
      const cat = item.category;
      const key = cat ? `cat:${cat.id}` : 'cat:uncategorized';
      const existing = map.get(key);
      if (existing) {
        existing.amount += item.effectiveAmount;
        existing.count += 1;
      } else {
        map.set(key, {
          key,
          label: cat?.name ?? 'Outras contas',
          icon: cat?.icon ?? 'Tag',
          color: cat?.color ?? '#64748B',
          amount: item.effectiveAmount,
          count: 1,
          kind: 'bill',
        });
      }
    }

    for (const exp of quickExpenses) {
      if (exp.amount <= 0) continue;
      quickSum += exp.amount;

      const linkedCat = exp.categoryId ? categoryMap.get(exp.categoryId) : undefined;
      const key = linkedCat ? `cat:${linkedCat.id}` : `quick:${exp.templateId || exp.name.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.amount += exp.amount;
        existing.count += 1;
        if (existing.kind === 'bill') existing.kind = 'mixed';
      } else {
        map.set(key, {
          key,
          label: linkedCat ? linkedCat.name : exp.name,
          icon: linkedCat ? linkedCat.icon : exp.icon,
          color: linkedCat ? linkedCat.color : exp.color,
          amount: exp.amount,
          count: 1,
          kind: 'quick',
        });
      }
    }

    const sorted = Array.from(map.values()).sort((a, b) => b.amount - a.amount);
    return {
      slices: sorted,
      grandTotal: billsSum + quickSum,
      billsTotal: billsSum,
      quickTotal: quickSum,
    };
  }, [items, quickExpenses, categoryMap]);

  // Limites mensais definidos nos Gastos Rápidos
  const limitsOverview = useMemo(() => {
    const spentByTemplate = new Map<string, number>();
    for (const exp of quickExpenses) {
      if (!exp.templateId) continue;
      spentByTemplate.set(exp.templateId, (spentByTemplate.get(exp.templateId) ?? 0) + exp.amount);
    }
    return quickTemplates
      .filter((t) => t.monthlyLimit && t.monthlyLimit > 0)
      .map((t) => {
        const spent = spentByTemplate.get(t.id) ?? 0;
        const limit = t.monthlyLimit!;
        const pct = Math.min(100, Math.round((spent / limit) * 100));
        return { template: t, spent, limit, pct, over: spent >= limit };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [quickTemplates, quickExpenses]);

  return (
    <div className="space-y-4">
      {/* Cartão principal: Distribuição "Onde gasto mais" */}
      <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center shrink-0">
              <PieChart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                Onde gasto mais
              </h2>
              <p className="text-[12.5px] text-[#6E6E73]">
                Distribuição de contas fixas + gastos rápidos no mês
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
              Total Analisado
            </p>
            <p className="text-[22px] font-semibold text-[#1D1D1F] tabular-nums money-sensitive leading-tight">
              {formatEuro(grandTotal)}
            </p>
          </div>
        </div>

        {/* Peso Contas vs Gastos Rápidos */}
        {grandTotal > 0 && (
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#F5F5F7] px-3.5 py-2.5">
              <p className="text-[11.5px] text-[#6E6E73] font-medium">Contas & Subscrições</p>
              <div className="flex items-baseline justify-between gap-2 mt-0.5">
                <span className="text-[16px] font-semibold text-[#1D1D1F] tabular-nums money-sensitive">
                  {formatEuro(billsTotal)}
                </span>
                <span className="text-[12px] font-semibold text-[#6E6E73] tabular-nums">
                  {Math.round((billsTotal / grandTotal) * 100)}%
                </span>
              </div>
            </div>
            <div className="rounded-2xl bg-[#F5F5F7] px-3.5 py-2.5">
              <p className="text-[11.5px] text-[#6E6E73] font-medium">Gastos Rápidos</p>
              <div className="flex items-baseline justify-between gap-2 mt-0.5">
                <span className="text-[16px] font-semibold text-[#1D1D1F] tabular-nums money-sensitive">
                  {formatEuro(quickTotal)}
                </span>
                <span className="text-[12px] font-semibold text-[#6E6E73] tabular-nums">
                  {Math.round((quickTotal / grandTotal) * 100)}%
                </span>
              </div>
            </div>
          </div>
        )}

        {slices.length === 0 ? (
          <div className="rounded-2xl bg-[#F5F5F7] p-8 text-center">
            <BarChart3 className="w-8 h-8 text-[#86868B] mx-auto mb-2" />
            <p className="text-[14.5px] font-semibold text-[#1D1D1F]">
              Sem despesas registadas neste mês
            </p>
            <p className="text-[12.5px] text-[#6E6E73] mt-1">
              Adiciona contas fixas ou toca nos teus Gastos Rápidos para ver o gráfico de
              distribuição.
            </p>
          </div>
        ) : (
          <>
            {/* Barra empilhada estilo "Armazenamento iPhone" */}
            <div className="h-3.5 w-full rounded-full bg-[#F2F2F7] overflow-hidden flex gap-[2px]">
              {slices.map((s) => {
                const widthPct = (s.amount / grandTotal) * 100;
                if (widthPct < 0.8) return null;
                return (
                  <div
                    key={s.key}
                    title={`${s.label}: ${formatEuro(s.amount)} (${Math.round(widthPct)}%)`}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-500"
                    style={{ width: `${widthPct}%`, backgroundColor: s.color }}
                  />
                );
              })}
            </div>

            {/* Ranking detalhado com barras individuais */}
            <div className="space-y-3">
              {slices.map((s, idx) => {
                const pct = grandTotal > 0 ? (s.amount / grandTotal) * 100 : 0;
                const pctLabel = pct < 1 ? '<1%' : `${Math.round(pct)}%`;
                return (
                  <div key={s.key} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[11.5px] font-semibold text-[#86868B] w-4 tabular-nums">
                          {idx + 1}.
                        </span>
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${s.color}1C`, color: s.color }}
                        >
                          <CategoryIcon
                            name={s.icon}
                            className="w-4 h-4"
                            style={{ color: s.color }}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                            {s.label}
                          </p>
                          <p className="text-[11.5px] text-[#6E6E73]">
                            {s.count} {s.count === 1 ? 'movimento' : 'movimentos'}
                            {s.kind === 'quick'
                              ? ' · Gasto rápido'
                              : s.kind === 'mixed'
                              ? ' · Contas + Rápidos'
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-[14.5px] font-semibold text-[#1D1D1F] tabular-nums money-sensitive">
                          {formatEuro(s.amount)}
                        </p>
                        <p className="text-[11.5px] font-medium text-[#6E6E73] tabular-nums">
                          {pctLabel}
                        </p>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-[#F2F2F7] overflow-hidden pl-0">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(2, pct)}%`,
                          backgroundColor: s.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Painel de Limites Mensais dos Gastos Rápidos */}
      {limitsOverview.length > 0 && (
        <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              Limites Mensais de Hábitos
            </h3>
            <p className="text-[12.5px] text-[#6E6E73]">
              Controlo dos tetos definidos nos teus Gastos Rápidos
            </p>
          </div>

          <div className="space-y-3">
            {limitsOverview.map(({ template, spent, limit, pct, over }) => {
              const near = !over && pct >= 75;
              const barColor = over ? '#EF4444' : near ? '#F59E0B' : '#34C759';
              const remaining = limit - spent;

              return (
                <div key={template.id} className="rounded-2xl bg-[#F5F5F7] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${template.color}1E`, color: template.color }}
                      >
                        <CategoryIcon
                          name={template.icon}
                          className="w-4 h-4"
                          style={{ color: template.color }}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                          {template.name}
                        </p>
                        <p
                          className={`text-[11.5px] font-medium tabular-nums ${
                            over ? 'text-red-600' : near ? 'text-amber-700' : 'text-[#6E6E73]'
                          }`}
                        >
                          {over
                            ? `Ultrapassado em ${formatEuro(Math.abs(remaining))}`
                            : `Faltam ${formatEuro(remaining)} até ao limite`}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-[14px] font-semibold text-[#1D1D1F] money-sensitive">
                        {formatEuro(spent)}{' '}
                        <span className="text-[12px] font-normal text-[#86868B]">
                          / {formatEuro(limit)}
                        </span>
                      </p>
                      <p
                        className={`text-[11.5px] font-semibold ${
                          over ? 'text-red-600' : near ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {pct}%
                      </p>
                    </div>
                  </div>

                  <div className="h-2 w-full rounded-full bg-black/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: barColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
