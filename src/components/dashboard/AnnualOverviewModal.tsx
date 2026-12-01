import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { buildMonthlyBillItems } from '../../lib/billing';
import { exportYearToCsv } from '../../lib/exportCsv';
import { formatEuro, MONTH_NAMES_PT, parseMonthKey } from '../../lib/format';
import type { Payment, QuickExpense } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';
import { Modal } from '../ui/Modal';

interface AnnualOverviewModalProps {
  open: boolean;
  onClose: () => void;
  onJumpToMonth: (monthKey: string) => void;
}

const SHORT_MONTHS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function AnnualOverviewModal({
  open,
  onClose,
  onJumpToMonth,
}: AnnualOverviewModalProps) {
  const {
    household,
    activeWriteScope,
    bills,
    categories,
    selectedMonth,
    repo,
    showToast,
  } = useApp();

  const initialYear = parseMonthKey(selectedMonth).year;
  const [year, setYear] = useState(initialYear);
  const [yearPayments, setYearPayments] = useState<Payment[]>([]);
  const [yearQuickExpenses, setYearQuickExpenses] = useState<QuickExpense[]>([]);
  const [loading, setLoading] = useState(false);
  const [focusedMonthIdx, setFocusedMonthIdx] = useState<number>(
    parseMonthKey(selectedMonth).month - 1
  );

  useEffect(() => {
    if (open) {
      const parsed = parseMonthKey(selectedMonth);
      setYear(parsed.year);
      setFocusedMonthIdx(parsed.month - 1);
    }
  }, [open, selectedMonth]);

  useEffect(() => {
    if (!open || !household?.id) return;
    let cancelled = false;
    setLoading(true);

    Promise.all([
      repo.getYearPayments(household.id, activeWriteScope, year).catch(() => []),
      repo.getYearQuickExpenses(household.id, year).catch(() => []),
    ])
      .then(([pays, quicks]) => {
        if (!cancelled) {
          setYearPayments(pays);
          setYearQuickExpenses(quicks);
        }
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) showToast('Não foi possível carregar o histórico anual.', 'error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, household?.id, year, activeWriteScope, repo, showToast]);

  const monthsData = useMemo(() => {
    const paymentsByMonth = new Map<string, Payment[]>();
    for (const p of yearPayments) {
      const arr = paymentsByMonth.get(p.monthKey) ?? [];
      arr.push(p);
      paymentsByMonth.set(p.monthKey, arr);
    }

    const quickByMonth = new Map<string, QuickExpense[]>();
    for (const q of yearQuickExpenses) {
      const arr = quickByMonth.get(q.monthKey) ?? [];
      arr.push(q);
      quickByMonth.set(q.monthKey, arr);
    }

    return Array.from({ length: 12 }, (_, idx) => {
      const monthKey = `${year}-${String(idx + 1).padStart(2, '0')}`;
      const items = buildMonthlyBillItems(
        bills,
        paymentsByMonth.get(monthKey) ?? [],
        categories,
        monthKey
      );
      const monthQuicks = quickByMonth.get(monthKey) ?? [];
      const billsTotal = items.reduce((sum, i) => sum + i.effectiveAmount, 0);
      const quickTotal = monthQuicks.reduce((sum, q) => sum + q.amount, 0);
      const paid = items.filter((i) => i.isPaid).reduce((sum, i) => sum + i.effectiveAmount, 0);
      return {
        idx,
        monthKey,
        shortLabel: SHORT_MONTHS[idx],
        fullLabel: `${MONTH_NAMES_PT[idx]} ${year}`,
        items,
        quickCount: monthQuicks.length,
        quickTotal,
        billsTotal,
        total: billsTotal + quickTotal,
        paid: paid + quickTotal,
      };
    });
  }, [year, bills, categories, yearPayments, yearQuickExpenses]);

  const stats = useMemo(() => {
    const annualTotal = monthsData.reduce((s, m) => s + m.total, 0);
    const maxMonth = monthsData.reduce(
      (best, m) => (m.total > best.total ? m : best),
      monthsData[0]
    );
    return {
      annualTotal,
      monthlyAvg: annualTotal / 12,
      maxTotal: maxMonth?.total ?? 0,
      peakMonth: maxMonth,
    };
  }, [monthsData]);

  if (!open || !household) return null;

  const focused = monthsData[focusedMonthIdx] ?? monthsData[0];

  const handleExportYear = () => {
    const count = exportYearToCsv(year, bills, yearPayments, categories, yearQuickExpenses);
    showToast(`Ficheiro Excel/CSV de ${year} exportado (${count} registos).`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Vista Anual"
      subtitle="Previsão e histórico dos 12 meses (Contas + Gastos Rápidos)"
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1 bg-[#F5F5F7] rounded-2xl p-1">
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              aria-label="Ano anterior"
              className="w-8 h-8 rounded-xl hover:bg-white text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-[15px] font-semibold tabular-nums text-[#1D1D1F]">
              {year}
            </span>
            <button
              type="button"
              onClick={() => setYear((y) => y + 1)}
              aria-label="Ano seguinte"
              className="w-8 h-8 rounded-xl hover:bg-white text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleExportYear}
            className="h-10 px-3.5 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#0071E3]" />
            <span>Exportar {year} (CSV)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-[#F5F5F7] p-3.5">
            <p className="text-[11.5px] font-medium uppercase tracking-wider text-[#86868B]">
              Total {year}
            </p>
            <p className="text-[20px] font-semibold tabular-nums money-sensitive text-[#1D1D1F] mt-0.5">
              {formatEuro(stats.annualTotal)}
            </p>
          </div>

          <div className="rounded-2xl bg-[#F5F5F7] p-3.5">
            <p className="text-[11.5px] font-medium uppercase tracking-wider text-[#86868B]">
              Média Mensal
            </p>
            <p className="text-[20px] font-semibold tabular-nums money-sensitive text-[#0071E3] mt-0.5">
              {formatEuro(stats.monthlyAvg)}
            </p>
          </div>

          <div className="rounded-2xl bg-amber-50/80 border border-amber-200/60 p-3.5">
            <div className="flex items-center gap-1 text-[11.5px] font-medium uppercase tracking-wider text-amber-800">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Mês Mais Pesado</span>
            </div>
            <p className="text-[16px] font-semibold tabular-nums text-[#1D1D1F] mt-0.5 truncate">
              {stats.maxTotal > 0 && stats.peakMonth ? (
                <>
                  {MONTH_NAMES_PT[stats.peakMonth.idx]} ·{' '}
                  <span className="money-sensitive inline-block">
                    {formatEuro(stats.peakMonth.total)}
                  </span>
                </>
              ) : (
                '—'
              )}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#F5F5F7] p-4">
          {loading ? (
            <div className="h-44 flex items-center justify-center gap-2 text-[13px] text-[#6E6E73]">
              <Loader2 className="w-4 h-4 animate-spin text-[#0071E3]" />
              <span>A calcular ano de {year}...</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-12 gap-1.5 sm:gap-2 items-end h-44 pt-4">
                {monthsData.map((m) => {
                  const pct =
                    stats.maxTotal > 0 ? Math.max(6, Math.round((m.total / stats.maxTotal) * 100)) : 4;
                  const isPeak = stats.maxTotal > 0 && m.total === stats.maxTotal;
                  const isFocused = m.idx === focusedMonthIdx;
                  const isCurrentSelected = m.monthKey === selectedMonth;

                  return (
                    <button
                      key={m.monthKey}
                      type="button"
                      onClick={() => setFocusedMonthIdx(m.idx)}
                      title={`${m.fullLabel}: ${formatEuro(m.total)}`}
                      className="group flex flex-col items-center justify-end h-full gap-1.5 cursor-pointer focus:outline-none"
                    >
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          className={`w-full max-w-[26px] rounded-t-lg rounded-b-sm transition-all duration-300 ${
                            m.total === 0
                              ? 'bg-black/10 dark:bg-white/10'
                              : isPeak
                              ? 'bg-gradient-to-t from-amber-500 to-orange-400'
                              : isFocused || isCurrentSelected
                              ? 'bg-gradient-to-t from-[#0071E3] to-[#38BDF8]'
                              : 'bg-[#0071E3]/35 group-hover:bg-[#0071E3]/65'
                          } ${isFocused ? 'ring-2 ring-offset-2 ring-[#0071E3] dark:ring-offset-[#2C2C2E]' : ''}`}
                          style={{ height: `${m.total === 0 ? 4 : pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-[10.5px] sm:text-[11px] font-medium ${
                          isFocused ? 'text-[#0071E3] font-semibold' : 'text-[#6E6E73]'
                        }`}
                      >
                        {m.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11.5px] text-[#6E6E73]">
                <span>Toca num mês para ver o detalhe</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
                  Pico anual
                </span>
              </div>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-black/[0.07] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-[15px] font-semibold text-[#1D1D1F]">{focused.fullLabel}</h3>
              <p className="text-[12.5px] text-[#6E6E73] tabular-nums">
                {focused.items.length} {focused.items.length === 1 ? 'conta' : 'contas'}
                {focused.quickCount > 0 && ` + ${focused.quickCount} rápidos`} · Total{' '}
                <strong className="text-[#1D1D1F] money-sensitive inline-block">
                  {formatEuro(focused.total)}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onJumpToMonth(focused.monthKey);
                onClose();
              }}
              className="px-3.5 py-2 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Abrir mês</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {focused.items.length === 0 && focused.quickCount === 0 ? (
            <p className="text-[13px] text-[#86868B] py-1">Sem despesas registadas neste mês.</p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto no-scrollbar">
              {focused.quickCount > 0 && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50/70 text-[13px]">
                  <span className="font-medium text-[#1D1D1F]">
                    Gastos Rápidos ({focused.quickCount}×)
                  </span>
                  <span className="font-semibold tabular-nums money-sensitive text-amber-800 shrink-0">
                    {formatEuro(focused.quickTotal)}
                  </span>
                </div>
              )}
              {focused.items.map((item) => (
                <div
                  key={item.bill.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F5F5F7] text-[13px]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <BrandAvatar
                      billName={item.bill.name}
                      categoryIcon={item.category?.icon}
                      categoryColor={item.category?.color}
                      size="sm"
                    />
                    <span className="font-medium text-[#1D1D1F] truncate">{item.bill.name}</span>
                  </div>
                  <span
                    className={`font-semibold tabular-nums money-sensitive shrink-0 ${
                      item.isPaid ? 'text-emerald-700' : 'text-[#1D1D1F]'
                    }`}
                  >
                    {formatEuro(item.effectiveAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
