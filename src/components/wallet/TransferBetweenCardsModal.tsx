import React, { useEffect, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro, parseCurrencyInput } from '../../lib/format';
import { Modal } from '../ui/Modal';

interface TransferBetweenCardsModalProps {
  open: boolean;
  onClose: () => void;
}

export function TransferBetweenCardsModal({ open, onClose }: TransferBetweenCardsModalProps) {
  const { household, bankAccounts, repo, showToast } = useApp();

  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || bankAccounts.length < 2) return;
    setFromId(bankAccounts[0].id);
    setToId(bankAccounts[1].id);
    setAmountInput('');
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || !household || bankAccounts.length < 2) return null;

  const fromAcc = bankAccounts.find((a) => a.id === fromId);
  const toAcc = bankAccounts.find((a) => a.id === toId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromId || !toId || fromId === toId) {
      showToast('Escolhe dois cartões diferentes.', 'error');
      return;
    }
    const parsed = parseCurrencyInput(amountInput);
    if (parsed === null || parsed <= 0) {
      showToast('Indica um valor válido superior a 0 €.', 'error');
      return;
    }

    setSaving(true);
    try {
      await repo.transferBetweenAccounts(household.id, fromId, toId, parsed);
      showToast(
        `Transferidos ${formatEuro(parsed)}: ${fromAcc?.name ?? ''} → ${toAcc?.name ?? ''}!`
      );
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível transferir entre cartões.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Transferir Entre Cartões"
      subtitle="Move saldo entre Novo Banco, Caixa Geral e Revolut sem alterar os gastos do mês"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[#6E6E73]">De (Origem)</label>
            <select
              value={fromId}
              onChange={(e) => {
                const next = e.target.value;
                setFromId(next);
                if (next === toId) {
                  const other = bankAccounts.find((a) => a.id !== next);
                  if (other) setToId(other.id);
                }
              }}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-[14px] font-medium text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
            >
              {bankAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({formatEuro(acc.balance)})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[#6E6E73]">Para (Destino)</label>
            <select
              value={toId}
              onChange={(e) => {
                const next = e.target.value;
                setToId(next);
                if (next === fromId) {
                  const other = bankAccounts.find((a) => a.id !== next);
                  if (other) setFromId(other.id);
                }
              }}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-[14px] font-medium text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
            >
              {bankAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({formatEuro(acc.balance)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12px] font-medium text-[#6E6E73]">Valor a mover (€)</label>
          <input
            type="text"
            inputMode="decimal"
            required
            autoFocus
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value.replace(/[^0-9.,]/g, ''))}
            placeholder="Ex: 50,00"
            className="w-full px-4 py-3.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[24px] font-semibold text-center tabular-nums"
          />
          <div className="flex flex-wrap gap-1.5 justify-center pt-1">
            {[10, 20, 50, 100, 200].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setAmountInput(String(v))}
                className="px-3 py-1 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[12px] font-medium text-[#1D1D1F] tabular-nums cursor-pointer"
              >
                {v} €
              </button>
            ))}
          </div>
        </div>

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
            disabled={saving || fromId === toId}
            className="flex-1 h-11 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[14px] font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <ArrowRightLeft className="w-4 h-4" />
            <span>{saving ? 'A transferir...' : 'Transferir'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
