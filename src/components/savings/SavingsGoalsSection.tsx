import React, { useMemo, useState } from 'react';
import { CheckCircle2, Minus, Pencil, PiggyBank, Plus, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatEuro,
  formatMonthLabel,
  getCurrentMonthKey,
  monthsBetween,
  parseCurrencyInput,
} from '../../lib/format';
import type { SavingsGoal } from '../../types';
import { CategoryIcon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { SavingsGoalModal } from './SavingsGoalModal';

const STARTER_GOALS: Array<Omit<SavingsGoal, 'id'>> = [
  {
    name: 'Fundo de Emergência',
    icon: 'Shield',
    color: '#10B981',
    targetAmount: 3000,
    currentAmount: 0,
    targetMonth: null,
    notes: 'Almofada de segurança para imprevistos',
  },
  {
    name: 'Férias',
    icon: 'Plane',
    color: '#0071E3',
    targetAmount: 1000,
    currentAmount: 0,
    targetMonth: null,
    notes: 'Viagem / escapadinha',
  },
  {
    name: 'Revisão do Carro',
    icon: 'Wrench',
    color: '#F59E0B',
    targetAmount: 600,
    currentAmount: 0,
    targetMonth: null,
    notes: 'Manutenção, pneus ou imprevistos',
  },
];

export function SavingsGoalsSection() {
  const { household, savingsGoals, repo, showToast, tx } = useApp();

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalToEdit, setGoalToEdit] = useState<SavingsGoal | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Modal rápido para adicionar ou levantar valor personalizado
  const [adjustTarget, setAdjustTarget] = useState<{
    goal: SavingsGoal;
    mode: 'add' | 'withdraw';
  } | null>(null);
  const [adjustValue, setAdjustValue] = useState('');

  const totals = useMemo(() => {
    const saved = savingsGoals.reduce((s, g) => s + g.currentAmount, 0);
    const target = savingsGoals.reduce((s, g) => s + g.targetAmount, 0);
    const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
    return { saved, target, pct };
  }, [savingsGoals]);

  if (!household) return null;

  const handleDelta = async (goal: SavingsGoal, delta: number) => {
    if (updatingId) return;
    const nextAmount = Math.min(1000000, Math.max(0, Number((goal.currentAmount + delta).toFixed(2))));
    setUpdatingId(goal.id);
    try {
      await repo.saveSavingsGoal(
        household.id,
        {
          name: goal.name,
          icon: goal.icon,
          color: goal.color,
          targetAmount: goal.targetAmount,
          currentAmount: nextAmount,
          targetMonth: goal.targetMonth,
          notes: goal.notes,
        },
        goal.id
      );
      if (delta > 0) {
        if (nextAmount >= goal.targetAmount && goal.currentAmount < goal.targetAmount) {
          showToast(`Parabéns! Meta "${goal.name}" atingida!`);
        } else {
          showToast(`+${formatEuro(delta)} em "${goal.name}"!`);
        }
      } else {
        showToast(`${formatEuro(Math.abs(delta))} retirados de "${goal.name}".`, 'info');
      }
    } catch (err) {
      console.error(err);
      showToast('Não foi possível atualizar o mealheiro.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmCustomAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const parsed = parseCurrencyInput(adjustValue);
    if (parsed === null || parsed <= 0) {
      showToast('Indica um valor válido superior a 0 €.', 'error');
      return;
    }
    const delta = adjustTarget.mode === 'add' ? parsed : -parsed;
    const goal = adjustTarget.goal;
    setAdjustTarget(null);
    setAdjustValue('');
    await handleDelta(goal, delta);
  };

  const handleCreateStarter = async (starter: Omit<SavingsGoal, 'id'>) => {
    try {
      await repo.saveSavingsGoal(household.id, starter);
      showToast(`Mealheiro "${starter.name}" criado!`);
    } catch (err) {
      console.error(err);
      showToast('Não foi possível criar o mealheiro.', 'error');
    }
  };

  const currentMonthKey = getCurrentMonthKey();

  return (
    <>
      <div className="space-y-4">
        {/* Resumo global dos Mealheiros */}
        <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
                <PiggyBank className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                  {tx('Savings Goals & Vaults', 'Mealheiros & Metas')}
                </h2>
                <p className="text-[12.5px] text-[#6E6E73]">
                  {tx('Dedicated savings buckets for personal goals', 'Poupanças separadas para objetivos pessoais')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setGoalToEdit(null);
                setGoalModalOpen(true);
              }}
              className="h-9 px-3.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span>{tx('New Goal', 'Novo Mealheiro')}</span>
            </button>
          </div>

          {savingsGoals.length > 0 && (
            <div className="rounded-2xl bg-[#F5F5F7] p-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2 flex-wrap">
                <div>
                  <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#86868B]">
                    {tx('Total Saved', 'Total Poupado')}
                  </p>
                  <p className="text-[28px] font-semibold tracking-[-0.03em] text-[#1D1D1F] tabular-nums money-sensitive leading-tight">
                    {formatEuro(totals.saved)}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-[12px] text-[#6E6E73]">
                    {tx('Overall target:', 'Objetivo global:')}{' '}
                    <strong className="text-[#1D1D1F] money-sensitive">
                      {formatEuro(totals.target)}
                    </strong>
                  </p>
                  <p className="text-[13px] font-semibold text-emerald-700">
                    {totals.pct}% {tx('completed', 'concluído')}
                  </p>
                </div>
              </div>
              <div className="h-2.5 w-full rounded-full bg-black/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#34C759] to-[#0071E3] transition-all duration-500"
                  style={{ width: `${totals.pct}%` }}
                />
              </div>
            </div>
          )}
        </section>

        {/* Lista de Mealheiros ou Sugestões Iniciais */}
        {savingsGoals.length === 0 ? (
          <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-4">
            <div className="text-center max-w-md mx-auto space-y-1">
              <Sparkles className="w-7 h-7 text-[#0071E3] mx-auto mb-1.5" />
              <h3 className="text-[15.5px] font-semibold text-[#1D1D1F]">
                Começa o teu primeiro mealheiro
              </h3>
              <p className="text-[13px] text-[#6E6E73]">
                Escolhe uma sugestão rápida abaixo ou cria uma meta personalizada com o botão acima.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {STARTER_GOALS.map((starter) => (
                <button
                  key={starter.name}
                  type="button"
                  onClick={() => handleCreateStarter(starter)}
                  className="p-4 rounded-2xl bg-[#F5F5F7] hover:bg-[#ECECF0] text-left transition-all flex flex-col gap-2 cursor-pointer"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${starter.color}1E`, color: starter.color }}
                  >
                    <CategoryIcon
                      name={starter.icon}
                      className="w-4 h-4"
                      style={{ color: starter.color }}
                    />
                  </div>
                  <div>
                    <p className="text-[14px] font-semibold text-[#1D1D1F]">{starter.name}</p>
                    <p className="text-[12px] text-[#6E6E73] tabular-nums">
                      Meta: {formatEuro(starter.targetAmount)}
                    </p>
                  </div>
                  <span className="text-[12px] font-medium text-[#0071E3] mt-auto">
                    + Adicionar
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savingsGoals.map((goal) => {
              const pct = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
              const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
              const reached = remaining === 0;
              const busy = updatingId === goal.id;

              let monthlySuggestion: string | null = null;
              if (!reached && goal.targetMonth) {
                const diffMonths = monthsBetween(currentMonthKey, goal.targetMonth);
                if (diffMonths >= 0) {
                  const neededPerMonth = remaining / (diffMonths + 1);
                  monthlySuggestion = `~${formatEuro(neededPerMonth)}/mês até ${formatMonthLabel(goal.targetMonth)}`;
                }
              }

              return (
                <div
                  key={goal.id}
                  className="apple-card rounded-[24px] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${goal.color}1C`, color: goal.color }}
                        >
                          <CategoryIcon
                            name={goal.icon}
                            className="w-5 h-5"
                            style={{ color: goal.color }}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="text-[15.5px] font-semibold text-[#1D1D1F] truncate">
                              {goal.name}
                            </h3>
                            {reached && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                                <CheckCircle2 className="w-3 h-3" />
                                Concluído
                              </span>
                            )}
                          </div>
                          <p className="text-[12px] text-[#6E6E73] truncate">
                            {monthlySuggestion ||
                              goal.notes ||
                              (reached ? 'Objetivo atingido!' : `Faltam ${formatEuro(remaining)}`)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setGoalToEdit(goal);
                          setGoalModalOpen(true);
                        }}
                        aria-label={`Editar ${goal.name}`}
                        className="w-8 h-8 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#6E6E73] hover:text-[#1D1D1F] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Valores + Progresso */}
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 tabular-nums">
                        <span className="text-[22px] font-semibold text-[#1D1D1F] money-sensitive">
                          {formatEuro(goal.currentAmount)}
                        </span>
                        <span className="text-[12.5px] font-medium text-[#6E6E73]">
                          de <span className="money-sensitive">{formatEuro(goal.targetAmount)}</span> ·{' '}
                          <strong className="text-[#1D1D1F]">{pct}%</strong>
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#F2F2F7] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: reached ? '#34C759' : goal.color,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Ações rápidas de reforço / levantamento */}
                  <div className="flex items-center gap-1.5 pt-2 border-t border-black/[0.05] flex-wrap">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelta(goal, 10)}
                      className="h-8 px-2.5 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[12.5px] font-semibold tabular-nums cursor-pointer disabled:opacity-50"
                    >
                      +10 €
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelta(goal, 50)}
                      className="h-8 px-2.5 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[12.5px] font-semibold tabular-nums cursor-pointer disabled:opacity-50"
                    >
                      +50 €
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setAdjustTarget({ goal, mode: 'add' });
                        setAdjustValue('');
                      }}
                      className="h-8 px-2.5 rounded-xl bg-[#0071E3]/10 hover:bg-[#0071E3]/15 text-[#0071E3] text-[12.5px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Reforçar</span>
                    </button>
                    {goal.currentAmount > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setAdjustTarget({ goal, mode: 'withdraw' });
                          setAdjustValue('');
                        }}
                        className="ml-auto h-8 px-2.5 rounded-xl hover:bg-red-50 text-[#86868B] hover:text-red-600 text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Minus className="w-3.5 h-3.5" />
                        <span>Retirar</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <SavingsGoalModal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        goalToEdit={goalToEdit}
      />

      {/* Modal de reforço / levantamento personalizado */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={
          adjustTarget?.mode === 'withdraw'
            ? `Retirar de ${adjustTarget.goal.name}`
            : `Reforçar ${adjustTarget?.goal.name ?? ''}`
        }
        subtitle={
          adjustTarget
            ? `Saldo atual: ${formatEuro(adjustTarget.goal.currentAmount)} / ${formatEuro(adjustTarget.goal.targetAmount)}`
            : undefined
        }
      >
        <form onSubmit={handleConfirmCustomAdjust} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-[#6E6E73]">Valor (€)</label>
            <input
              type="text"
              inputMode="decimal"
              required
              autoFocus
              value={adjustValue}
              onChange={(e) => setAdjustValue(e.target.value)}
              placeholder="Ex: 100,00"
              className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[24px] font-semibold text-center tabular-nums"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="flex-1 h-11 rounded-2xl bg-[#F5F5F7] text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`flex-1 h-11 rounded-2xl text-white text-[14px] font-medium cursor-pointer ${
                adjustTarget?.mode === 'withdraw'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-[#0071E3] hover:bg-[#0077ED]'
              }`}
            >
              Confirmar
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
