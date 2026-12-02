import { useState } from 'react';
import { Check, Clock, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { todayDateKey } from '../../lib/dates';

const WEEKLY_AMOUNT = 20;

function getIsoWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

interface StoredWeeklyState {
  receivedWeek?: string;
  snoozedOnDate?: string;
}

function readState(householdId: string): StoredWeeklyState {
  try {
    const raw = localStorage.getItem(`radar_weekly_cash_v1_${householdId}`);
    return raw ? (JSON.parse(raw) as StoredWeeklyState) : {};
  } catch {
    return {};
  }
}

function writeState(householdId: string, next: StoredWeeklyState): void {
  try {
    localStorage.setItem(`radar_weekly_cash_v1_${householdId}`, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function WeeklyCashReminder() {
  const { household, bankAccounts, repo, showToast, tx } = useApp();
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);

  if (!household) return null;

  const cashAccount = bankAccounts.find((a) => a.bankKey === 'cash');
  if (!cashAccount) return null;

  const weekKey = getIsoWeekKey();
  const today = todayDateKey();
  const state = readState(household.id);

  // Se já recebeu esta semana ou disse "Ainda não" hoje, não mostra (tick força re-read)
  if (tick >= 0 && (state.receivedWeek === weekKey || state.snoozedOnDate === today)) {
    return null;
  }

  const handleReceive = async () => {
    setBusy(true);
    try {
      await repo.adjustBankAccountBalance(household.id, cashAccount.id, WEEKLY_AMOUNT);
      writeState(household.id, { receivedWeek: weekKey });
      setTick((t) => t + 1);
      showToast(`+${WEEKLY_AMOUNT} € adicionados à Carteira!`, 'success', {
        label: 'Desfazer',
        onClick: async () => {
          await repo.adjustBankAccountBalance(household.id, cashAccount.id, -WEEKLY_AMOUNT);
          writeState(household.id, {});
          setTick((t) => t + 1);
          showToast('Lançamento semanal anulado.', 'info');
        },
      });
    } catch {
      showToast('Não foi possível somar à Carteira.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleNotYet = () => {
    writeState(household.id, { ...state, snoozedOnDate: today });
    setTick((t) => t + 1);
    showToast('Sem problema! Volto a perguntar-te amanhã.', 'info');
  };

  return (
    <div className="mb-3 rounded-2xl tint-amber px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-slide-up">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
          <Wallet className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold leading-snug">
            {tx(
              `Have you added this week's ${WEEKLY_AMOUNT} € cash top-up?`,
              `Já adicionaste o reforço semanal de ${WEEKLY_AMOUNT} € em dinheiro esta semana?`
            )}
          </p>
          <p className="text-[11.5px] opacity-80">
            {tx(
              `Adds directly to your ${cashAccount.name} in 1 tap.`,
              `Soma diretamente à tua ${cashAccount.name} em 1 toque.`
            )}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleNotYet}
          disabled={busy}
          className="h-8 px-3 rounded-xl bg-black/10 dark:bg-white/10 hover:bg-black/15 dark:hover:bg-white/15 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{tx('Not yet', 'Ainda não')}</span>
        </button>

        <button
          type="button"
          onClick={handleReceive}
          disabled={busy}
          className="h-8 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[12px] font-bold inline-flex items-center gap-1 shadow-xs cursor-pointer disabled:opacity-60"
        >
          <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
          <span>{tx(`Yes, +${WEEKLY_AMOUNT} €`, `Sim, +${WEEKLY_AMOUNT} €`)}</span>
        </button>
      </div>
    </div>
  );
}
