import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Loader2, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTime, formatEuro, MONTH_NAMES_PT, parseMonthKey } from '../../lib/format';
import type { Bill, Payment, SpaceScope } from '../../types';
import { Modal } from '../ui/Modal';

interface BillHistoryModalProps {
  open: boolean;
  onClose: () => void;
  bill: Bill | null;
  scope: SpaceScope;
}

export function BillHistoryModal({ open, onClose, bill, scope }: BillHistoryModalProps) {
  const { household, repo, showToast } = useApp();
  const [history, setHistory] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);

  const billId = bill?.id ?? null;
  const householdId = household?.id ?? null;
  const scopeKey = scope.kind === 'private' ? `private:${scope.ownerUid}` : 'shared';

  useEffect(() => {
    if (!open || !householdId || !billId) return;
    let cancelled = false;
    setLoading(true);
    repo
      .getBillPaymentHistory(householdId, scope, billId)
      .then((list) => {
        if (!cancelled) setHistory(list.slice(-12)); // últimos 12 pagamentos
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) showToast('Não foi possível carregar o histórico.', 'error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, householdId, billId, scopeKey, repo, showToast]);

  const stats = useMemo(() => {
    if (history.length === 0) return null;
    const amounts = history.map((p) => p.amountPaid);
    const sum = amounts.reduce((a, b) => a + b, 0);
    const avg = sum / amounts.length;
    const min = Math.min(...amounts);
    const max = Math.max(...amounts);
    const last = amounts[amounts.length - 1];
    const diffPct = avg > 0 ? Math.round(((last - avg) / avg) * 100) : 0;
    return { avg, min, max, last, diffPct };
  }, [history]);

  if (!open || !bill) return null;

  const formatShortMonth = (mk: string) => {
    const { year, month } = parseMonthKey(mk);
    return `${MONTH_NAMES_PT[month - 1].slice(0, 3)} ${String(year).slice(2)}`;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Evolução · ${bill.name}`}
      subtitle="Histórico dos últimos pagamentos registados (até 12 meses)"
      maxWidthClass="sm:max-w-xl"
    >
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-[#6E6E73]">
          <Loader2 className="w-6 h-6 animate-spin text-[#0071E3]" />
          <span className="text-[13px]">A carregar evolução...</span>
        </div>
      ) : history.length === 0 || !stats ? (
        <div className="py-12 text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F5F5F7] text-[#86868B] flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
          <p className="text-[15px] font-semibold text-[#1D1D1F]">Sem histórico pago ainda</p>
          <p className="text-[13px] text-[#6E6E73] max-w-xs mx-auto">
            À medida que fores marcando esta conta como paga em cada mês, a evolução aparece aqui
            automaticamente.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* KPIs */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#F5F5F7] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#86868B] font-medium">
                Média Real
              </p>
              <p className="text-[18px] font-semibold tabular-nums money-sensitive text-[#0071E3] mt-0.5">
                {formatEuro(stats.avg)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F5F5F7] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#86868B] font-medium">
                Mínimo
              </p>
              <p className="text-[18px] font-semibold tabular-nums money-sensitive text-emerald-700 mt-0.5">
                {formatEuro(stats.min)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F5F5F7] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#86868B] font-medium">
                Máximo
              </p>
              <p className="text-[18px] font-semibold tabular-nums money-sensitive text-[#1D1D1F] mt-0.5">
                {formatEuro(stats.max)}
              </p>
            </div>
          </div>

          {/* Alerta de variação do último mês */}
          {history.length >= 2 && stats.diffPct !== 0 && (
            <div
              className={`rounded-2xl px-4 py-2.5 text-[13px] font-medium flex items-center gap-2 ${
                stats.diffPct > 0
                  ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
              }`}
            >
              {stats.diffPct > 0 ? (
                <ArrowUpRight className="w-4 h-4 shrink-0" />
              ) : (
                <ArrowDownRight className="w-4 h-4 shrink-0" />
              )}
              <span>
                Último pagamento (
                <span className="money-sensitive inline-block">{formatEuro(stats.last)}</span>) ficou{' '}
                <strong>{Math.abs(stats.diffPct)}%</strong>{' '}
                {stats.diffPct > 0 ? 'acima' : 'abaixo'} da média habitual.
              </span>
            </div>
          )}

          {/* Gráfico de Barras */}
          <div className="rounded-2xl bg-[#F5F5F7] p-4">
            <div className="flex items-end justify-around gap-2 h-40 pt-5">
              {history.map((p) => {
                const pct =
                  stats.max > 0 ? Math.max(12, Math.round((p.amountPaid / stats.max) * 100)) : 20;
                const isHighest = history.length >= 2 && p.amountPaid === stats.max;
                return (
                  <div
                    key={p.id}
                    className="flex-1 max-w-[44px] flex flex-col items-center justify-end h-full gap-1.5"
                  >
                    <span className="text-[10px] font-medium text-[#6E6E73] tabular-nums money-sensitive">
                      {Math.round(p.amountPaid)}€
                    </span>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[26px] rounded-t-lg rounded-b-sm transition-all duration-300 ${
                          isHighest
                            ? 'bg-gradient-to-t from-amber-500 to-orange-400'
                            : 'bg-gradient-to-t from-[#0071E3] to-[#38BDF8]'
                        }`}
                        style={{ height: `${pct}%` }}
                        title={`${formatShortMonth(p.monthKey)}: ${formatEuro(p.amountPaid)}`}
                      />
                    </div>
                    <span className="text-[10.5px] text-[#6E6E73] truncate max-w-full">
                      {formatShortMonth(p.monthKey)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Lista detalhada (mais recente primeiro) */}
          <div className="space-y-1.5 max-h-48 overflow-y-auto no-scrollbar">
            {[...history].reverse().map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-[13px]"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#1D1D1F]">{formatShortMonth(p.monthKey)}</p>
                  <p className="text-[11.5px] text-[#6E6E73] truncate">
                    Pago por {p.paidByName}
                    {p.paidAt ? ` · ${formatDateTime(p.paidAt)}` : ''}
                    {p.notes ? ` · ${p.notes}` : ''}
                  </p>
                </div>
                <span className="font-semibold tabular-nums money-sensitive text-[#1D1D1F] shrink-0">
                  {formatEuro(p.amountPaid)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
