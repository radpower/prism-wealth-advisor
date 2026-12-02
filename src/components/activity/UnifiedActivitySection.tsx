import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Flame,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatEuro,
  formatMonthLabel,
  getCurrentMonthKey,
  getDaysInMonth,
  parseMonthKey,
} from '../../lib/format';
import type { IncomeEntry, MonthlyBillItem, QuickExpense } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';
import { CategoryIcon } from '../ui/Icon';
import { BankCsvImportModal } from './BankCsvImportModal';

interface UnifiedActivitySectionProps {
  items: MonthlyBillItem[];
  quickExpenses: QuickExpense[];
  monthIncomes: IncomeEntry[];
  selectedMonth: string;
  onEditBill: (item: MonthlyBillItem) => void;
}

type FeedFilter = 'all' | 'income' | 'bill' | 'quick';

interface FeedRow {
  id: string;
  kind: 'income' | 'bill' | 'quick';
  day: number;
  sortTs: number;
  title: string;
  subtitle: string;
  amount: number; // positivo p/ entrada, negativo p/ saída
  icon: string;
  color: string;
  isPaid?: boolean;
  billItem?: MonthlyBillItem;
  quickExpenseId?: string;
}

const WEEKDAYS_PT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function UnifiedActivitySection({
  items,
  quickExpenses,
  monthIncomes,
  selectedMonth,
  onEditBill,
}: UnifiedActivitySectionProps) {
  const { household, repo, showToast, lang, tx } = useApp();
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const [query, setQuery] = useState('');
  const [deletingQuickId, setDeletingQuickId] = useState<string | null>(null);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  const { year, month } = parseMonthKey(selectedMonth);
  const daysInMonth = Math.max(28, Math.min(31, getDaysInMonth(selectedMonth) || 30));
  const currentMonthKey = getCurrentMonthKey();
  const isCurrentMonth = selectedMonth === currentMonthKey;
  const isPastMonth = selectedMonth < currentMonthKey;
  const todayDay = new Date().getDate();
  const elapsedDays = isCurrentMonth ? Math.min(daysInMonth, todayDay) : isPastMonth ? daysInMonth : 0;

  // Dia da semana do dia 1 (0 = Segunda ... 6 = Domingo)
  const firstWeekdayOffset = useMemo(() => {
    const jsDay = new Date(year, month - 1, 1).getDay(); // 0=Dom, 1=Seg...
    return Number.isNaN(jsDay) ? 0 : (jsDay + 6) % 7;
  }, [year, month]);

  // Constrói lista unificada estilo extrato Revolut
  const allRows = useMemo<FeedRow[]>(() => {
    const rows: FeedRow[] = [];

    for (const inc of monthIncomes) {
      rows.push({
        id: `inc:${inc.id}`,
        kind: 'income',
        day: 1,
        sortTs: new Date(year, month - 1, 1, 8, 0).getTime(),
        title: inc.name || 'Entrada',
        subtitle: inc.isRecurring ? 'Entrada mensal' : 'Entrada deste mês',
        amount: Math.abs(Number(inc.amount) || 0),
        icon: inc.icon || 'Wallet',
        color: inc.color || '#10B981',
      });
    }

    for (const item of items) {
      let day = Math.min(daysInMonth, Math.max(1, Number(item.dueDayClamped) || 1));
      let ts = new Date(year, month - 1, day, 12, 0).getTime();
      if (item.isPaid && item.payment?.paidAt) {
        const pd = new Date(item.payment.paidAt);
        if (!Number.isNaN(pd.getTime())) {
          const mk = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}`;
          if (mk === selectedMonth) {
            day = Math.min(daysInMonth, Math.max(1, pd.getDate()));
            ts = pd.getTime();
          }
        }
      }
      rows.push({
        id: `bill:${item.bill.id}`,
        kind: 'bill',
        day,
        sortTs: ts,
        title: item.bill.name || 'Despesa',
        subtitle: item.isPaid
          ? `${item.category?.name ?? 'Conta'} · ${item.bill.isDirectDebit ? 'Debitada' : 'Paga'}`
          : item.bill.isDirectDebit
          ? `${item.category?.name ?? 'Conta'} · Debitada dia ${item.dueDayClamped}`
          : `${item.category?.name ?? 'Conta'} · Vence dia ${item.dueDayClamped}`,
        amount: -Math.abs(Number(item.effectiveAmount) || 0),
        icon: item.category?.icon ?? 'Tag',
        color: item.category?.color ?? '#64748B',
        isPaid: item.isPaid,
        billItem: item,
      });
    }

    for (const exp of quickExpenses) {
      const d = new Date(exp.spentAt);
      const day = Number.isNaN(d.getTime()) ? 1 : Math.min(daysInMonth, Math.max(1, d.getDate()));
      rows.push({
        id: `quick:${exp.id}`,
        kind: 'quick',
        day,
        sortTs: Number.isNaN(d.getTime()) ? new Date(year, month - 1, day).getTime() : d.getTime(),
        title: exp.name || 'Gasto rápido',
        subtitle: exp.notes ? `Gasto rápido · ${exp.notes}` : 'Gasto rápido',
        amount: -Math.abs(Number(exp.amount) || 0),
        icon: exp.icon || 'Zap',
        color: exp.color || '#F59E0B',
        quickExpenseId: exp.id,
      });
    }

    return rows.sort((a, b) => b.sortTs - a.sortTs);
  }, [monthIncomes, items, quickExpenses, selectedMonth, year, month, daysInMonth]);

  // Totais por dia para o Calendário Heatmap + contador "Dias a 0 €"
  const { dailySpend, dailyIncome, maxDailySpend, zeroSpendDays } = useMemo(() => {
    const spend = new Array<number>(daysInMonth + 1).fill(0);
    const inc = new Array<number>(daysInMonth + 1).fill(0);

    for (const r of allRows) {
      if (r.day < 1 || r.day > daysInMonth) continue;
      if (r.amount < 0) spend[r.day] += Math.abs(r.amount);
      else inc[r.day] += r.amount;
    }

    let maxVal = 0;
    let zeroCount = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      if (spend[d] > maxVal) maxVal = spend[d];
      if (d <= elapsedDays && spend[d] === 0) zeroCount += 1;
    }

    return {
      dailySpend: spend,
      dailyIncome: inc,
      maxDailySpend: maxVal,
      zeroSpendDays: zeroCount,
    };
  }, [allRows, daysInMonth, elapsedDays]);

  // Filtros do extrato
  const filteredRows = useMemo(() => {
    const q = query
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    return allRows.filter((row) => {
      if (selectedDay !== null && row.day !== selectedDay) return false;
      if (feedFilter !== 'all' && row.kind !== feedFilter) return false;
      if (q) {
        const hay = `${row.title} ${row.subtitle}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRows, selectedDay, feedFilter, query]);

  const groupedByDay = useMemo(() => {
    const map = new Map<number, FeedRow[]>();
    for (const r of filteredRows) {
      const list = map.get(r.day) ?? [];
      list.push(r);
      map.set(r.day, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [filteredRows]);

  const totals = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const r of filteredRows) {
      if (r.amount > 0) inflow += r.amount;
      else outflow += Math.abs(r.amount);
    }
    return { inflow, outflow, net: inflow - outflow };
  }, [filteredRows]);

  const handleDeleteQuick = async (expenseId: string, title: string) => {
    if (!household || deletingQuickId) return;
    setDeletingQuickId(expenseId);
    try {
      await repo.deleteQuickExpense(household.id, expenseId);
      showToast(`"${title}" removido.`, 'info');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível remover o gasto.', 'error');
    } finally {
      setDeletingQuickId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. CALENDÁRIO VISUAL (HEATMAP + DIAS A 0 €) */}
      <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[16.5px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                {tx(`${formatMonthLabel(selectedMonth)} Calendar`, `Calendário de ${formatMonthLabel(selectedMonth)}`)}
              </h2>
              <p className="text-[12px] text-[#6E6E73]">
                {tx('Tap a day to filter the statement below', 'Toca num dia para filtrar o extrato abaixo')}
              </p>
            </div>
          </div>

          {elapsedDays > 0 && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[12.5px] font-semibold tabular-nums">
              <Flame className="w-3.5 h-3.5" />
              <span>
                {zeroSpendDays}{' '}
                {zeroSpendDays === 1 ? tx('0 € day', 'dia a 0 €') : tx('0 € days', 'dias a 0 €')}
              </span>
            </div>
          )}
        </div>

        {/* Grelha 7 colunas Seg..Dom */}
        <div>
          <div className="grid grid-cols-7 gap-1.5 mb-1.5 text-center">
            {(lang === 'en' ? WEEKDAYS_EN : WEEKDAYS_PT).map((wd) => (
              <span key={wd} className="text-[11px] font-semibold text-[#86868B] uppercase">
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstWeekdayOffset }).map((_, i) => (
              <div key={`pad-${i}`} className="h-11 sm:h-12" />
            ))}

            {Array.from({ length: daysInMonth }, (_, idx) => {
              const day = idx + 1;
              const spent = dailySpend[day] ?? 0;
              const gotIncome = (dailyIncome[day] ?? 0) > 0;
              const isToday = isCurrentMonth && day === todayDay;
              const isElapsedZero = day <= elapsedDays && spent === 0;
              const isSelected = selectedDay === day;

              const intensity = maxDailySpend > 0 ? spent / maxDailySpend : 0;
              let cellBg = 'surface-tile';
              if (spent > 0) {
                if (intensity >= 0.65) {
                  cellBg = 'tint-red';
                } else if (intensity >= 0.3) {
                  cellBg = 'tint-amber';
                } else {
                  cellBg = 'tint-blue';
                }
              } else if (isElapsedZero) {
                cellBg = 'tint-emerald';
              }

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay((cur) => (cur === day ? null : day))}
                  title={
                    spent > 0
                      ? `Dia ${day}: ${formatEuro(spent)} gastos`
                      : isElapsedZero
                      ? `Dia ${day}: 0 € gastos!`
                      : `Dia ${day}`
                  }
                  className={`relative h-11 sm:h-12 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${cellBg} ${
                    isSelected
                      ? 'ring-2 ring-[#0071E3] scale-[1.03] z-10'
                      : isToday
                      ? 'ring-1 ring-[#0071E3]/60'
                      : 'border-transparent'
                  }`}
                >
                  <span
                    className={`text-[12.5px] font-semibold tabular-nums leading-none ${
                      isToday ? 'text-[#0071E3]' : 'text-[#1D1D1F]'
                    }`}
                  >
                    {day}
                  </span>

                  {spent > 0 ? (
                    <span className="text-[9.5px] font-semibold text-[#6E6E73] tabular-nums money-sensitive mt-0.5 leading-none truncate max-w-[90%]">
                      {Math.round(spent)}€
                    </span>
                  ) : gotIncome ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1" />
                  ) : isElapsedZero ? (
                    <span className="text-[9px] font-semibold text-emerald-700 mt-0.5 leading-none">
                      0€
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Legenda */}
        <div className="pt-2 border-t border-black/[0.05] flex items-center justify-between gap-2 flex-wrap text-[11px] text-[#6E6E73]">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400/60 inline-block" />
              {tx('0 € day', 'Dia a 0 €')}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0071E3]/40 inline-block" />
              {tx('Low', 'Baixo')}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400/70 inline-block" />
              {tx('Medium', 'Médio')}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-400/70 inline-block" />
              {tx('High', 'Elevado')}
            </span>
          </div>

          {selectedDay !== null && (
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="text-[#0071E3] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{tx(`Day ${selectedDay} selected`, `Dia ${selectedDay} selecionado`)}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* 2. EXTRATO UNIFICADO ESTILO REVOLUT */}
      <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-[16.5px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              {tx('Monthly Statement', 'Extrato do Mês')}
              {selectedDay !== null && (
                <span className="text-[#0071E3]"> · {tx(`Day ${selectedDay}`, `Dia ${selectedDay}`)}</span>
              )}
            </h2>
            <p className="text-[12px] text-[#6E6E73] tabular-nums">
              {filteredRows.length}{' '}
              {filteredRows.length === 1 ? tx('transaction', 'movimento') : tx('transactions', 'movimentos')}
              {totals.inflow > 0 && (
                <>
                  {' '}
                  ·{' '}
                  <span className="text-emerald-700 font-medium money-sensitive">
                    +{formatEuro(totals.inflow)}
                  </span>
                </>
              )}
              {totals.outflow > 0 && (
                <>
                  {' '}
                  ·{' '}
                  <span className="text-[#1D1D1F] font-medium money-sensitive">
                    -{formatEuro(totals.outflow)}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setCsvImportOpen(true)}
              className="h-8 px-3 rounded-xl tint-blue text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{tx('Import CSV', 'Importar CSV')}</span>
            </button>

            {/* Filtros de tipo */}
            <div className="inline-flex surface-pill-bar p-1 rounded-xl">
              {(
                [
                  { id: 'all', label: tx('All', 'Tudo') },
                  { id: 'income', label: tx('Inflows', 'Entradas') },
                  { id: 'bill', label: tx('Bills', 'Contas') },
                  { id: 'quick', label: tx('Quick', 'Rápidos') },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFeedFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[12px] font-medium transition-all cursor-pointer ${
                    feedFilter === f.id
                      ? 'surface-pill-active'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Pesquisa unificada */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tx('Search statement (e.g. Netflix, Fuel, Salary...)', 'Pesquisar no extrato (ex: Netflix, Gasolina, Salário...)')}
            className="w-full pl-10 pr-9 py-2.5 rounded-2xl surface-input focus:outline-none text-[14px]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpar pesquisa"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#86868B] hover:text-[#1D1D1F] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Lista agrupada por dia */}
        {groupedByDay.length === 0 ? (
          <div className="rounded-2xl surface-tile p-8 text-center">
            <p className="text-[14px] font-semibold text-[#1D1D1F]">Sem movimentos encontrados</p>
            <p className="text-[12.5px] text-[#6E6E73] mt-1">
              {selectedDay !== null
                ? `Não há registos no dia ${selectedDay} com estes filtros.`
                : 'Regista contas, gastos rápidos ou entradas para ver o teu extrato unificado.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedByDay.map(([day, rows]) => {
              const dayOut = rows
                .filter((r) => r.amount < 0)
                .reduce((s, r) => s + Math.abs(r.amount), 0);
              return (
                <div key={day} className="space-y-1.5">
                  <div className="flex items-center justify-between px-1 text-[11.5px] font-semibold text-[#86868B] uppercase tracking-wider">
                    <span>
                      Dia {day} · {formatMonthLabel(selectedMonth)}
                    </span>
                    {dayOut > 0 && (
                      <span className="tabular-nums money-sensitive">-{formatEuro(dayOut)}</span>
                    )}
                  </div>

                  <div className="rounded-2xl surface-tile divide-y divide-black/[0.05] overflow-hidden">
                    {rows.map((row) => (
                      <div
                        key={row.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-3 hover:bg-black/[0.02] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {row.kind === 'bill' && row.billItem ? (
                            <BrandAvatar
                              billName={row.billItem.bill.name}
                              categoryIcon={row.billItem.category?.icon}
                              categoryColor={row.billItem.category?.color}
                              size="sm"
                            />
                          ) : row.kind === 'quick' ? (
                            <BrandAvatar
                              billName={row.title}
                              categoryIcon={row.icon}
                              categoryColor={row.color}
                              size="sm"
                            />
                          ) : (
                            <div
                              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${row.color}1E`, color: row.color }}
                            >
                              <CategoryIcon
                                name={row.icon}
                                className="w-4 h-4"
                                style={{ color: row.color }}
                              />
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                                {row.title}
                              </p>
                              {row.kind === 'bill' &&
                                (row.isPaid ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5 text-[#86868B] shrink-0" />
                                ))}
                            </div>
                            <p className="text-[11.5px] text-[#6E6E73] truncate">{row.subtitle}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-[14px] font-semibold tabular-nums money-sensitive inline-flex items-center gap-0.5 ${
                              row.amount > 0 ? 'text-emerald-700' : 'text-[#1D1D1F]'
                            }`}
                          >
                            {row.amount > 0 ? (
                              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5 text-[#86868B]" />
                            )}
                            {row.amount > 0
                              ? `+${formatEuro(row.amount)}`
                              : `-${formatEuro(Math.abs(row.amount))}`}
                          </span>

                          {row.kind === 'bill' && row.billItem && row.billItem.bill.isActive && (
                            <button
                              type="button"
                              onClick={() => onEditBill(row.billItem!)}
                              className="text-[11.5px] font-medium text-[#0071E3] hover:underline cursor-pointer"
                            >
                              Editar
                            </button>
                          )}

                          {row.kind === 'quick' && row.quickExpenseId && (
                            <button
                              type="button"
                              disabled={deletingQuickId === row.quickExpenseId}
                              onClick={() => handleDeleteQuick(row.quickExpenseId!, row.title)}
                              aria-label={`Remover ${row.title}`}
                              className="w-7 h-7 rounded-lg hover:bg-red-50 text-[#86868B] hover:text-red-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <BankCsvImportModal open={csvImportOpen} onClose={() => setCsvImportOpen(false)} />
    </div>
  );
}
