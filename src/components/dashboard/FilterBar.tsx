import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpDown, Search, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro } from '../../lib/format';
import type { Category, MonthlyBillItem, StatusFilter } from '../../types';
import { CategoryIcon } from '../ui/Icon';

export type BillSortOption = 'due' | 'amount' | 'name';

interface FilterBarProps {
  statusFilter: StatusFilter;
  onStatusChange: (status: StatusFilter) => void;
  categoryFilter: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: BillSortOption;
  onSortChange: (sort: BillSortOption) => void;
  categories: Category[];
  allMonthItems: MonthlyBillItem[];
  counts: { all: number; pending: number; paid: number };
}

export function FilterBar({
  statusFilter,
  onStatusChange,
  categoryFilter,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  categories,
  allMonthItems,
  counts,
}: FilterBarProps) {
  const { lang, tx } = useApp();
  const statusOptions: Array<{ value: StatusFilter; label: string; count: number }> = [
    { value: 'all', label: tx('All', 'Todas'), count: counts.all },
    { value: 'pending', label: tx('Pending', 'Pendentes'), count: counts.pending },
    { value: 'paid', label: tx('Paid', 'Pagas'), count: counts.paid },
  ];

  const trackRef = useRef<HTMLDivElement>(null);
  const optRefs = useRef<Partial<Record<StatusFilter, HTMLButtonElement | null>>>({});
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const measure = () => {
      const btn = optRefs.current[statusFilter];
      if (!btn) return;
      setPill({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (trackRef.current) ro.observe(trackRef.current);
    return () => ro.disconnect();
  }, [statusFilter, counts.all, counts.pending, counts.paid, lang]);

  const categoryCountMap = new Map<string, number>();
  for (const item of allMonthItems) {
    categoryCountMap.set(
      item.bill.categoryId,
      (categoryCountMap.get(item.bill.categoryId) ?? 0) + 1
    );
  }

  // Mostra primeiro as categorias que têm contas neste mês, mantendo a ordem dentro de cada grupo
  const orderedCategories = [...categories].sort((a, b) => {
    const ca = categoryCountMap.get(a.id) ?? 0;
    const cb = categoryCountMap.get(b.id) ?? 0;
    if ((ca > 0) !== (cb > 0)) return ca > 0 ? -1 : 1;
    return 0;
  });

  const activeCategory = categoryFilter
    ? categories.find((c) => c.id === categoryFilter) ?? null
    : null;

  const categorySummary = activeCategory
    ? (() => {
        const catItems = allMonthItems.filter((i) => i.bill.categoryId === activeCategory.id);
        const total = catItems.reduce((s, i) => s + i.effectiveAmount, 0);
        const paidCount = catItems.filter((i) => i.isPaid).length;
        const pendingCount = catItems.length - paidCount;
        return { count: catItems.length, total, paidCount, pendingCount };
      })()
    : null;

  return (
    <div className="space-y-3">
      {/* Linha 1: Controlo Segmentado com Sliding Spring Pill + Pesquisa Rápida + Ordenação */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div
          ref={trackRef}
          className="relative inline-flex surface-pill-bar p-1 rounded-2xl w-full md:w-auto shrink-0"
        >
          {pill.ready && (
            <span
              aria-hidden="true"
              className="sliding-pill-indicator surface-pill-active absolute top-1 bottom-1 left-0 rounded-xl pointer-events-none"
              style={{
                transform: `translate3d(${pill.left}px, 0, 0)`,
                width: `${pill.width}px`,
              }}
            />
          )}
          {statusOptions.map((opt) => {
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                ref={(el) => {
                  optRefs.current[opt.value] = el;
                }}
                type="button"
                onClick={() => onStatusChange(opt.value)}
                className={`relative z-10 flex-1 md:flex-none px-3.5 sm:px-4 py-1.5 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  active ? 'text-[#1D1D1F] font-semibold' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full tabular-nums ${
                    active
                      ? 'bg-black/[0.08] dark:bg-white/[0.12] text-[#1D1D1F]'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#86868B]'
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pesquisa + Ordenação */}
        <div className="flex items-center gap-2 flex-1 md:max-w-md md:justify-end">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={tx('Search bills...', 'Pesquisar conta...')}
              aria-label={tx('Search bills', 'Pesquisar conta')}
              className="w-full h-10 pl-9 pr-8 rounded-2xl surface-input text-[13.5px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={tx('Clear search', 'Limpar pesquisa')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[#86868B] hover:text-[#1D1D1F] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="relative shrink-0 flex items-center">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as BillSortOption)}
              aria-label={tx('Sort bills', 'Ordenar contas')}
              className="h-10 pl-8 pr-3 py-0 leading-10 rounded-2xl surface-input text-[13px] font-medium cursor-pointer appearance-none"
            >
              <option value="due">{tx('Due date', 'Vencimento')}</option>
              <option value="amount">{tx('Highest amount', 'Maior valor')}</option>
              <option value="name">{tx('Name (A–Z)', 'Nome (A–Z)')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Pills de Categorias (quebra de linha limpa para mostrar todas sem cortes) */}
      {orderedCategories.length > 0 && (
        <div
          data-no-swipe="true"
          className="flex flex-wrap items-center gap-1.5 sm:gap-2"
        >
          <button
            type="button"
            onClick={() => onCategoryChange(null)}
            className={`shrink-0 h-8 px-3 sm:px-3.5 rounded-full text-[12.5px] sm:text-[13px] font-medium transition-all cursor-pointer border ${
              categoryFilter === null
                ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                : 'surface-tile text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            {tx('All categories', 'Todas as categorias')}
          </button>

          {orderedCategories.map((cat) => {
            const active = categoryFilter === cat.id;
            const count = categoryCountMap.get(cat.id) ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onCategoryChange(active ? null : cat.id)}
                className={`shrink-0 h-8 px-2.5 sm:px-3 rounded-full text-[12.5px] sm:text-[13px] font-medium transition-all cursor-pointer border inline-flex items-center gap-1.5 ${
                  active
                    ? 'text-white border-transparent shadow-xs'
                    : count > 0
                    ? 'surface-elevated text-[#1D1D1F] hover:opacity-95'
                    : 'surface-tile text-[#6E6E73] opacity-75 hover:opacity-100 hover:text-[#1D1D1F]'
                }`}
                style={active ? { backgroundColor: cat.color } : undefined}
              >
                <CategoryIcon
                  name={cat.icon}
                  className="w-3.5 h-3.5"
                  style={{ color: active ? '#FFFFFF' : cat.color }}
                />
                <span>{cat.name}</span>
                {count > 0 && (
                  <span
                    className={`text-[10.5px] px-1.5 py-0.2 rounded-full tabular-nums font-semibold ${
                      active
                        ? 'bg-white/25 text-white'
                        : 'bg-black/[0.08] dark:bg-white/[0.12] text-[#6E6E73]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Subtotal da Categoria Filtrada */}
      {activeCategory && categorySummary && (
        <div className="apple-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `${activeCategory.color}1F`,
                color: activeCategory.color,
              }}
            >
              <CategoryIcon name={activeCategory.icon} className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate">
                {activeCategory.name}
              </p>
              <p className="text-[12px] text-[#6E6E73]">
                {categorySummary.count}{' '}
                {categorySummary.count === 1 ? 'conta no mês' : 'contas no mês'}
                {categorySummary.count > 0 &&
                  ` · ${categorySummary.paidCount} ${
                    categorySummary.paidCount === 1 ? 'paga' : 'pagas'
                  }, ${categorySummary.pendingCount} ${
                    categorySummary.pendingCount === 1 ? 'pendente' : 'pendentes'
                  }`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-[17px] font-semibold tabular-nums money-sensitive text-[#1D1D1F]">
              {formatEuro(categorySummary.total)}
            </span>
            <button
              type="button"
              onClick={() => onCategoryChange(null)}
              aria-label="Limpar filtro de categoria"
              className="w-7 h-7 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#6E6E73] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
