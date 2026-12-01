import React, { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro, parseCurrencyInput } from '../../lib/format';
import type { BankAccount } from '../../types';
import { Modal } from '../ui/Modal';

interface CashQuickAdjustModalProps {
  open: boolean;
  account: BankAccount | null;
  initialMode: 'add' | 'subtract';
  onClose: () => void;
}

const CHIPS_ADD = [5, 10, 20, 50, 100];
const CHIPS_SUB = [1, 2, 5, 10, 20];

export function CashQuickAdjustModal({
  open,
  account,
  initialMode,
  onClose,
}: CashQuickAdjustModalProps) {
  const { household, selectedMonth, repo, showToast } = useApp();

  const [mode, setMode] = useState<'add' | 'subtract'>(initialMode);
  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [recordInMonth, setRecordInMonth] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setAmountInput(initialMode === 'add' ? '20' : '');
    setNote('');
    setRecordInMonth(false);
    setSaving(false);
  }, [open, initialMode]);

  if (!open || !account || !household) return null;

  const chips = mode === 'add' ? CHIPS_ADD : CHIPS_SUB;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseCurrencyInput(amountInput);
    if (parsed === null || parsed <= 0) {
      showToast('Indica um valor válido superior a 0 €.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (mode === 'add') {
        if (recordInMonth) {
          const createdIncomeId = await repo.saveIncome(
            household.id,
            {
              name: note.trim() || 'Dinheiro (Carteira)',
              amount: parsed,
              isRecurring: false,
              monthKey: selectedMonth,
              endMonth: null,
              icon: 'Wallet',
              color: '#D97706',
              notes: 'Adicionado à Carteira',
              accountId: account.id,
            },
            undefined,
            { applyToAccount: true }
          );
          showToast(
            `+${formatEuro(parsed)} na ${account.name} (registado nas Entradas)`,
            'success',
            {
              label: 'Desfazer',
              onClick: async () => {
                await repo.deleteIncome(household.id, createdIncomeId, {
                  reverseAccount: { accountId: account.id, amount: parsed },
                });
                showToast('Movimento anulado.', 'info');
              },
            }
          );
        } else {
          await repo.adjustBankAccountBalance(household.id, account.id, parsed);
          showToast(`+${formatEuro(parsed)} adicionados à ${account.name}!`, 'success', {
            label: 'Desfazer',
            onClick: async () => {
              await repo.adjustBankAccountBalance(household.id, account.id, -parsed);
              showToast('Movimento anulado.', 'info');
            },
          });
        }
      } else {
        if (recordInMonth) {
          const createdId = await repo.addQuickExpense(household.id, {
            templateId: null,
            name: note.trim() || 'Gasto em dinheiro',
            icon: 'Wallet',
            color: '#D97706',
            categoryId: '',
            amount: parsed,
            monthKey: selectedMonth,
            notes: 'Pago em dinheiro (Carteira)',
            accountId: account.id,
          });
          showToast(
            `-${formatEuro(parsed)} da ${account.name} (registado no mês)`,
            'info',
            {
              label: 'Desfazer',
              onClick: async () => {
                await repo.deleteQuickExpense(household.id, createdId);
                showToast('Movimento anulado.', 'info');
              },
            }
          );
        } else {
          await repo.adjustBankAccountBalance(household.id, account.id, -parsed);
          showToast(`-${formatEuro(parsed)} retirados da ${account.name}.`, 'info', {
            label: 'Desfazer',
            onClick: async () => {
              await repo.adjustBankAccountBalance(household.id, account.id, parsed);
              showToast('Movimento anulado.', 'info');
            },
          });
        }
      }
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível atualizar a carteira.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={account.name}
      subtitle={`Dinheiro atual na carteira: ${formatEuro(account.balance)}`}
      maxWidthClass="sm:max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Toggle Adicionar vs Subtrair */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('add')}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
              mode === 'add'
                ? 'border-emerald-500 bg-emerald-50/80 text-emerald-700'
                : 'border-black/[0.06] bg-[#F5F5F7] text-[#6E6E73]'
            }`}
          >
            <Plus className="w-4 h-4 shrink-0" strokeWidth={2.5} />
            <div>
              <p className="text-[13.5px] font-semibold leading-tight">Adicionar</p>
              <p className="text-[11px] opacity-80">Ex: Levantamento / Extra</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('subtract')}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
              mode === 'subtract'
                ? 'border-amber-500 bg-amber-50/80 text-amber-900'
                : 'border-black/[0.06] bg-[#F5F5F7] text-[#6E6E73]'
            }`}
          >
            <Minus className="w-4 h-4 shrink-0" strokeWidth={2.5} />
            <div>
              <p className="text-[13.5px] font-semibold leading-tight">Subtrair</p>
              <p className="text-[11px] opacity-80">Gastei em dinheiro</p>
            </div>
          </button>
        </div>

        {/* Valor + Atalhos */}
        <div className="space-y-2">
          <label className="block text-[12px] font-medium text-[#6E6E73] ml-1">Valor (€)</label>
          <input
            type="text"
            inputMode="decimal"
            required
            autoFocus
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value.replace(/[^0-9.,]/g, ''))}
            placeholder="0,00"
            className="w-full px-4 py-3.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[26px] font-semibold text-center tabular-nums"
          />

          <div className="flex flex-wrap gap-1.5 justify-center pt-0.5">
            {chips.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setAmountInput(String(v))}
                className="px-3 py-1.5 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[12.5px] font-medium tabular-nums cursor-pointer"
              >
                {mode === 'add' ? `+${v} €` : `-${v} €`}
              </button>
            ))}
          </div>
        </div>

        {/* Opção para registar também no histórico/totais do mês */}
        <label className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] cursor-pointer">
          <span className="text-[12.5px] font-medium text-[#1D1D1F]">
            {mode === 'add'
              ? 'Contar também nas Entradas deste mês'
              : 'Registar também nos Gastos Rápidos deste mês'}
          </span>
          <input
            type="checkbox"
            checked={recordInMonth}
            onChange={(e) => setRecordInMonth(e.target.checked)}
            className="w-4 h-4 accent-[#0071E3] cursor-pointer shrink-0"
          />
        </label>

        {recordInMonth && (
          <input
            type="text"
            maxLength={80}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              mode === 'add' ? 'Descrição (ex: Levantamento, Extra)' : 'Onde gastaste? (ex: Café, Lanche)'
            }
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[14px] animate-fade-in"
          />
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-2xl bg-[#F5F5F7] text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className={`flex-1 h-11 rounded-2xl text-white text-[14px] font-semibold shadow-sm disabled:opacity-60 cursor-pointer ${
              mode === 'add'
                ? 'bg-[#28A745] hover:bg-[#23963D]'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {saving
              ? 'A guardar...'
              : mode === 'add'
              ? 'Adicionar à Carteira'
              : 'Subtrair da Carteira'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
