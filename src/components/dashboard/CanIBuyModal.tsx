import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  PiggyBank,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatEuro,
  getCurrentMonthKey,
  getDaysInMonth,
  parseCurrencyInput,
} from '../../lib/format';
import { Modal } from '../ui/Modal';

interface CanIBuyModalProps {
  open: boolean;
  onClose: () => void;
  monthTotalOutflow: number;
  reserveMonthly: number;
  onJumpToSavings: () => void;
}

export function CanIBuyModal({
  open,
  onClose,
  monthTotalOutflow,
  reserveMonthly,
  onJumpToSavings,
}: CanIBuyModalProps) {
  const { household, monthIncomes, selectedMonth, repo, showToast } = useApp();

  const [itemName, setItemName] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [creatingGoal, setCreatingGoal] = useState(false);

  useEffect(() => {
    if (!open) return;
    setItemName('');
    setPriceInput('');
    setCreatingGoal(false);
  }, [open]);

  if (!open || !household) return null;

  const incomesSum = monthIncomes.reduce((s, i) => s + i.amount, 0);
  const availableBudget =
    incomesSum > 0 ? incomesSum : household.monthlyBudget && household.monthlyBudget > 0 ? household.monthlyBudget : 0;
  const hasBudget = availableBudget > 0;

  const daysInMonth = getDaysInMonth(selectedMonth);
  const isCurrent = selectedMonth === getCurrentMonthKey();
  const remainingDays = isCurrent
    ? Math.max(1, daysInMonth - new Date().getDate() + 1)
    : daysInMonth;

  const freeBefore = hasBudget ? availableBudget - (monthTotalOutflow + reserveMonthly) : 0;
  const dailyBefore = hasBudget ? freeBefore / remainingDays : 0;

  const price = parseCurrencyInput(priceInput) ?? 0;
  const hasPrice = price > 0;

  const freeAfter = hasBudget ? freeBefore - price : 0;
  const dailyAfter = hasBudget ? freeAfter / remainingDays : 0;

  let verdict: 'safe' | 'tight' | 'danger' | 'nobudget' = 'nobudget';
  if (hasBudget && hasPrice) {
    if (freeAfter < 0) verdict = 'danger';
    else if (dailyAfter < 5 || (freeBefore > 0 && price / freeBefore > 0.65)) verdict = 'tight';
    else verdict = 'safe';
  }

  const handleCreateGoalForItem = async () => {
    if (!hasPrice || creatingGoal) return;
    setCreatingGoal(true);
    try {
      await repo.saveSavingsGoal(household.id, {
        name: itemName.trim() || `Compra (${formatEuro(price)})`,
        icon: 'Sparkles',
        color: '#0071E3',
        targetAmount: price,
        currentAmount: 0,
        targetMonth: null,
        notes: 'Criado pelo simulador "Posso Comprar?"',
      });
      showToast(`Mealheiro "${itemName.trim() || 'Nova compra'}" criado!`);
      onClose();
      onJumpToSavings();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível criar o mealheiro.', 'error');
    } finally {
      setCreatingGoal(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Posso Comprar Isto?"
      subtitle="Simula o impacto no teu mês antes de gastar"
      maxWidthClass="sm:max-w-md"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-7 space-y-1">
            <label className="block text-[12px] font-medium text-[#6E6E73]">
              O que queres comprar? (opcional)
            </label>
            <input
              type="text"
              maxLength={60}
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Ex: Ténis, Jantar, Jogo..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14px]"
            />
          </div>

          <div className="sm:col-span-5 space-y-1">
            <label className="block text-[12px] font-medium text-[#6E6E73]">Preço (€)</label>
            <input
              type="text"
              inputMode="decimal"
              autoFocus
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              placeholder="0,00"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[18px] font-semibold tabular-nums"
            />
          </div>
        </div>

        {/* Atalhos rápidos de valores */}
        <div className="flex flex-wrap gap-1.5">
          {[15, 30, 50, 80, 120, 250].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setPriceInput(String(v))}
              className="px-2.5 py-1 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[12px] font-medium text-[#1D1D1F] tabular-nums cursor-pointer"
            >
              {v} €
            </button>
          ))}
        </div>

        {/* Resultado da simulação */}
        {!hasPrice ? (
          <div className="rounded-2xl bg-[#F5F5F7] p-6 text-center space-y-1">
            <Calculator className="w-6 h-6 text-[#0071E3] mx-auto" />
            <p className="text-[13.5px] font-medium text-[#1D1D1F]">
              Escreve um valor acima para ver o impacto imediato
            </p>
            {hasBudget ? (
              <p className="text-[12px] text-[#6E6E73] tabular-nums">
                Saldo livre atual:{' '}
                <strong className="money-sensitive inline-block">{formatEuro(freeBefore)}</strong> (
                <span className="money-sensitive inline-block">{formatEuro(dailyBefore)}/dia</span>)
              </p>
            ) : (
              <p className="text-[12px] text-[#6E6E73]">
                Dica: define o teu dinheiro disponível em <strong>Entradas</strong> para o cálculo
                exato do saldo livre.
              </p>
            )}
          </div>
        ) : hasBudget ? (
          <div className="space-y-3 animate-fade-in">
            {/* Veredito */}
            <div
              className={`rounded-2xl p-4 border flex items-start gap-3 ${
                verdict === 'safe'
                  ? 'bg-emerald-50 border-emerald-200/70 text-emerald-800'
                  : verdict === 'tight'
                  ? 'bg-amber-50 border-amber-200/80 text-amber-900'
                  : 'bg-red-50 border-red-200/70 text-red-700'
              }`}
            >
              {verdict === 'safe' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
              ) : verdict === 'tight' ? (
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
              ) : (
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
              )}
              <div>
                <p className="text-[14.5px] font-semibold">
                  {verdict === 'safe' ? (
                    'Tranquilo — cabe bem no teu mês'
                  ) : verdict === 'tight' ? (
                    'Cabe, mas aperta bastante os próximos dias'
                  ) : (
                    <>
                      Ultrapassa o disponível em{' '}
                      <span className="money-sensitive inline-block">
                        {formatEuro(Math.abs(freeAfter))}
                      </span>
                    </>
                  )}
                </p>
                <p className="text-[12px] opacity-90 mt-0.5">
                  {verdict === 'danger' ? (
                    'Melhor criar um Mealheiro e juntar aos poucos sem arrebentar este mês.'
                  ) : (
                    <>
                      Para os próximos {remainingDays} {remainingDays === 1 ? 'dia' : 'dias'}, ficas
                      com{' '}
                      <span className="money-sensitive inline-block">
                        {formatEuro(Math.max(0, dailyAfter))}/dia
                      </span>
                      .
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Antes → Depois */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#F5F5F7] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                  Saldo Livre
                </p>
                <div className="flex items-center gap-1.5 mt-1 text-[13.5px] font-semibold tabular-nums flex-wrap">
                  <span className="text-[#6E6E73] money-sensitive">{formatEuro(freeBefore)}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#86868B]" />
                  <span
                    className={`money-sensitive ${
                      freeAfter < 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatEuro(freeAfter)}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#F5F5F7] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                  Disponível / Dia
                </p>
                <div className="flex items-center gap-1.5 mt-1 text-[13.5px] font-semibold tabular-nums flex-wrap">
                  <span className="text-[#6E6E73] money-sensitive">{formatEuro(dailyBefore)}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#86868B]" />
                  <span
                    className={`money-sensitive ${
                      dailyAfter < 5 ? 'text-red-600' : 'text-[#0071E3]'
                    }`}
                  >
                    {formatEuro(dailyAfter)}
                  </span>
                </div>
              </div>
            </div>

            {/* Botão 1 clique para transformar em Mealheiro */}
            <button
              type="button"
              disabled={creatingGoal}
              onClick={handleCreateGoalForItem}
              className="w-full h-11 rounded-2xl bg-[#0071E3]/10 hover:bg-[#0071E3]/15 text-[#0071E3] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <PiggyBank className="w-4 h-4" />
              <span>
                {creatingGoal
                  ? 'A criar mealheiro...'
                  : 'Guardar como objetivo nos Mealheiros'}
              </span>
            </button>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#F5F5F7] p-4 space-y-3 animate-fade-in">
            <p className="text-[13.5px] text-[#1D1D1F] leading-relaxed">
              Esta compra aumentaria o teu total do mês de{' '}
              <strong className="tabular-nums">{formatEuro(monthTotalOutflow)}</strong> para{' '}
              <strong className="tabular-nums text-[#0071E3]">
                {formatEuro(monthTotalOutflow + price)}
              </strong>
              .
            </p>
            <button
              type="button"
              disabled={creatingGoal}
              onClick={handleCreateGoalForItem}
              className="w-full h-10 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <PiggyBank className="w-4 h-4" />
              <span>Criar Mealheiro de {formatEuro(price)}</span>
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
