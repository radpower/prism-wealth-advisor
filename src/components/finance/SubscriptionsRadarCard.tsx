import { useMemo, useState } from 'react';
import { Scissors, Sparkles, Tv } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro } from '../../lib/format';
import type { Category, MonthlyBillItem } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';

interface SubscriptionsRadarCardProps {
  items: MonthlyBillItem[];
  categories: Category[];
}

const KNOWN_SUB_KEYWORDS = [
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
  'solinca',
  'fitness hut',
  'vivagym',
  'holmes place',
  'ginasio',
  'ginásio',
  'strava',
  'crunchyroll',
  'dazn',
  'sport tv',
  'eleven',
  'nordvpn',
  'uber one',
  'glovo',
  'subscric',
];

function normalizeStr(v: string): string {
  return v
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function SubscriptionsRadarCard({ items, categories }: SubscriptionsRadarCardProps) {
  const { tx } = useApp();
  const [simulatedCancelIds, setSimulatedCancelIds] = useState<string[]>([]);

  const subscriptions = useMemo(() => {
    const subCatIds = new Set(
      categories
        .filter((c) => normalizeStr(c.name).includes('subscric'))
        .map((c) => c.id)
    );

    return items
      .filter((item) => {
        if (!item.bill.isActive) return false;
        if (subCatIds.has(item.bill.categoryId)) return true;
        const n = normalizeStr(item.bill.name);
        return KNOWN_SUB_KEYWORDS.some((kw) => n.includes(kw));
      })
      .map((item) => {
        let monthly = item.effectiveAmount;
        if (item.bill.frequency === 'annual') monthly = item.effectiveAmount / 12;
        else if (item.bill.frequency === 'quarterly') monthly = item.effectiveAmount / 3;
        else if (item.bill.frequency === 'bimonthly') monthly = item.effectiveAmount / 2;
        return {
          item,
          monthly,
          annual: monthly * 12,
        };
      })
      .sort((a, b) => b.monthly - a.monthly);
  }, [items, categories]);

  const totals = useMemo(() => {
    const totalMonthly = subscriptions.reduce((s, x) => s + x.monthly, 0);
    const savedMonthly = subscriptions
      .filter((x) => simulatedCancelIds.includes(x.item.bill.id))
      .reduce((s, x) => s + x.monthly, 0);
    return {
      totalMonthly,
      totalAnnual: totalMonthly * 12,
      savedMonthly,
      savedAnnual: savedMonthly * 12,
    };
  }, [subscriptions, simulatedCancelIds]);

  const toggleSimulate = (billId: string) => {
    setSimulatedCancelIds((prev) =>
      prev.includes(billId) ? prev.filter((id) => id !== billId) : [...prev, billId]
    );
  };

  if (subscriptions.length === 0) return null;

  return (
    <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-pink-500/15 text-pink-500 flex items-center justify-center shrink-0">
            <Tv className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              {tx('Subscriptions Radar & Cut Simulator', 'Radar de Subscrições & Simulador de Corte')}
            </h3>
            <p className="text-[12.5px] text-[#6E6E73]">
              {tx(
                'Tap a subscription to simulate how much you would save per year if cancelled',
                'Toca numa subscrição para simular quanto pouparias num ano se a cancelasses'
              )}
            </p>
          </div>
        </div>

        <div className="text-right tabular-nums money-sensitive">
          <p className="text-[17px] font-bold text-[#1D1D1F]">
            {formatEuro(totals.totalMonthly)}
            <span className="text-[12px] font-medium text-[#86868B]">{tx('/mo', '/mês')}</span>
          </p>
          <p className="text-[11.5px] font-semibold text-pink-500">
            {formatEuro(totals.totalAnnual)}{tx('/yr', '/ano')}
          </p>
        </div>
      </div>

      {/* Banner animado de poupança simulada */}
      {totals.savedAnnual > 0 && (
        <div className="rounded-2xl tint-emerald px-4 py-3 flex items-center justify-between gap-3 flex-wrap animate-fade-in">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4.5 h-4.5 shrink-0" />
            <div>
              <p className="text-[13.5px] font-bold tabular-nums money-sensitive">
                {tx('Simulated savings:', 'Poupança simulada:')} +{formatEuro(totals.savedAnnual)}{tx('/yr', '/ano')} (+{formatEuro(totals.savedMonthly)}{tx('/mo', '/mês')})
              </p>
              <p className="text-[11.5px] opacity-85">
                {simulatedCancelIds.length}{' '}
                {simulatedCancelIds.length === 1
                  ? tx('simulated subscription', 'subscrição simulada')
                  : tx('simulated subscriptions', 'subscrições simuladas')}{' '}
                — {tx('no real data was changed.', 'nenhum dado real foi alterado.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSimulatedCancelIds([])}
            className="h-7 px-2.5 rounded-lg bg-black/10 dark:bg-white/15 text-[11.5px] font-semibold cursor-pointer"
          >
            {tx('Reset', 'Repor')}
          </button>
        </div>
      )}

      {/* Lista de subscrições com simulador 1-toque */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {subscriptions.map(({ item, monthly, annual }) => {
          const isCut = simulatedCancelIds.includes(item.bill.id);
          return (
            <button
              key={item.bill.id}
              type="button"
              onClick={() => toggleSimulate(item.bill.id)}
              className={`text-left rounded-2xl p-3.5 border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                isCut
                  ? 'tint-emerald opacity-85'
                  : 'surface-tile hover:border-pink-500/35'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandAvatar
                  billName={item.bill.name}
                  categoryIcon={item.category?.icon}
                  categoryColor={item.category?.color}
                  size="sm"
                />
                <div className="min-w-0">
                  <p
                    className={`text-[13.5px] font-semibold truncate ${
                      isCut ? 'line-through opacity-75' : 'text-[#1D1D1F]'
                    }`}
                  >
                    {item.bill.name}
                  </p>
                  <p className="text-[11px] text-[#86868B]">
                    {item.bill.isDirectDebit
                      ? `Debitada dia ${item.dueDayClamped}`
                      : `Dia ${item.dueDayClamped}`}
                    {' · '}
                    <span className="money-sensitive inline-block">{formatEuro(annual)}/ano</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[13.5px] font-semibold tabular-nums money-sensitive text-[#1D1D1F]">
                  {formatEuro(monthly)}
                </span>
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                    isCut
                      ? 'bg-emerald-500 text-white'
                      : 'surface-elevated text-[#86868B]'
                  }`}
                  title={isCut ? 'Anular simulação' : 'Simular cancelamento'}
                >
                  <Scissors className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
