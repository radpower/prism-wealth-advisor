import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BANK_STYLE_PRESETS } from '../../lib/defaults';
import { parseCurrencyInput } from '../../lib/format';
import type { BankAccount, BankKey } from '../../types';
import { Modal } from '../ui/Modal';
import { BankBrandMark, BankCardVisual } from './BankCardVisual';

interface BankAccountModalProps {
  open: boolean;
  onClose: () => void;
  accountToEdit: BankAccount | null;
}

const BANK_KEYS: BankKey[] = [
  'novobanco',
  'cgd',
  'revolut',
  'millennium',
  'santander',
  'activobank',
  'moey',
  'cash',
  'other',
];

export function BankAccountModal({ open, onClose, accountToEdit }: BankAccountModalProps) {
  const { household, bankAccounts, repo, showToast } = useApp();

  const [bankKey, setBankKey] = useState<BankKey>('novobanco');
  const [name, setName] = useState('');
  const [balanceInput, setBalanceInput] = useState('0');
  const [last4, setLast4] = useState('');
  const [saving, setSaving] = useState(false);

  const editId = accountToEdit?.id ?? null;

  useEffect(() => {
    if (!open) return;
    if (accountToEdit) {
      setBankKey(accountToEdit.bankKey);
      setName(accountToEdit.name);
      setBalanceInput(String(accountToEdit.balance).replace('.', ','));
      setLast4(accountToEdit.last4 ?? '');
    } else {
      setBankKey('other');
      setName('');
      setBalanceInput('0');
      setLast4('');
    }
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editId]);

  if (!open || !household) return null;

  const preset = BANK_STYLE_PRESETS[bankKey] ?? BANK_STYLE_PRESETS.other;

  const handleSelectBankKey = (key: BankKey) => {
    setBankKey(key);
    if (!accountToEdit || !name.trim() || Object.values(BANK_STYLE_PRESETS).some((p) => p.label === name)) {
      setName(key === 'cgd' ? 'Caixa Geral' : BANK_STYLE_PRESETS[key].label);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Dá um nome ao cartão / conta.', 'error');
      return;
    }

    const parsed = balanceInput.trim() === '' ? 0 : parseCurrencyInput(balanceInput);
    if (parsed === null || parsed < -1000000 || parsed > 1000000) {
      showToast('Indica um saldo válido em euros (ex: 450,50).', 'error');
      return;
    }

    setSaving(true);
    try {
      await repo.saveBankAccount(
        household.id,
        {
          name: trimmed,
          bankKey,
          balance: parsed,
          colorFrom: preset.colorFrom,
          colorTo: preset.colorTo,
          last4: last4.replace(/\D/g, '').slice(0, 4),
          sortOrder: accountToEdit ? accountToEdit.sortOrder : bankAccounts.length,
        },
        accountToEdit?.id
      );
      showToast(accountToEdit ? `Saldo de ${trimmed} atualizado!` : `Cartão ${trimmed} adicionado!`);
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível guardar o cartão.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!accountToEdit) return;
    if (
      !window.confirm(
        `Remover o cartão "${accountToEdit.name}"? (As contas e movimentos já registados mantêm-se no histórico.)`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      await repo.deleteBankAccount(household.id, accountToEdit.id);
      showToast(`Cartão ${accountToEdit.name} removido.`, 'info');
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível remover o cartão.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={accountToEdit ? `Editar ${accountToEdit.name}` : 'Novo Cartão / Conta'}
      subtitle="Define o saldo atual — é atualizado automaticamente quando pagas ou recebes"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Pré-visualização realista estilo Apple Wallet */}
        <BankCardVisual
          compact
          account={{
            id: accountToEdit?.id ?? 'preview',
            name: name.trim() || preset.label,
            bankKey,
            balance: parseCurrencyInput(balanceInput) ?? 0,
            colorFrom: preset.colorFrom,
            colorTo: preset.colorTo,
            last4: last4.replace(/\D/g, '').slice(0, 4),
            sortOrder: 0,
          }}
        />

        {/* Saldo atual (destaque) */}
        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">
            Saldo atual nesta conta (€)
          </label>
          <input
            type="text"
            inputMode="decimal"
            required
            autoFocus
            value={balanceInput}
            onChange={(e) => setBalanceInput(e.target.value.replace(/[^0-9.,-]/g, ''))}
            placeholder="Ex: 320,50"
            className="w-full px-4 py-3.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[24px] font-semibold text-center tabular-nums"
          />
        </div>

        {/* Banco */}
        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">Banco / Estilo</label>
          <div className="grid grid-cols-3 gap-1.5">
            {BANK_KEYS.map((key) => {
              const p = BANK_STYLE_PRESETS[key];
              const active = bankKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectBankKey(key)}
                  className={`px-2.5 py-2 rounded-xl text-[12px] font-medium text-left flex items-center gap-1.5 border transition-all cursor-pointer ${
                    active
                      ? 'border-[#0071E3] bg-[#0071E3]/10 text-[#1D1D1F]'
                      : 'border-transparent bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  <BankBrandMark bankKey={key} size="xs" tintedBg />
                  <span className="truncate">{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Nome + Últimos 4 dígitos */}
        <div className="grid grid-cols-12 gap-2.5">
          <div className="col-span-8 space-y-1.5">
            <label className="block text-[12px] font-medium text-[#6E6E73]">Nome do cartão</label>
            <input
              type="text"
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Novo Banco, Caixa Geral, Revolut..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14.5px]"
            />
          </div>

          <div className="col-span-4 space-y-1.5">
            <label className="block text-[12px] font-medium text-[#6E6E73]">
              4 dígitos (opc.)
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={last4}
              onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="1234"
              className="w-full px-3 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14.5px] font-mono text-center"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2">
          {accountToEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={handleDelete}
              className="h-11 px-3.5 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 text-[13.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Remover</span>
            </button>
          )}
          <div className="flex-1" />
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-2xl bg-[#F5F5F7] text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-11 px-5 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[14px] font-medium shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'A guardar...' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
