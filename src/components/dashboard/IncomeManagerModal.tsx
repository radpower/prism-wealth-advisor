import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Repeat, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro, formatMonthLabel, parseCurrencyInput } from '../../lib/format';
import type { IncomeEntry } from '../../types';
import { CategoryIcon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { MonthPicker } from '../ui/MonthPicker';
import { CardSelector } from '../wallet/CardSelector';

interface IncomeManagerModalProps {
  open: boolean;
  onClose: () => void;
  defaultAccountId?: string | null;
  startInCreateMode?: boolean;
}

const INCOME_PRESETS = [
  {
    name: 'Transferência MB WAY',
    icon: 'Smartphone',
    color: '#10B981',
    isRecurring: false,
  },
  {
    name: 'Depósito / Entrada',
    icon: 'CreditCard',
    color: '#0071E3',
    isRecurring: false,
  },
  {
    name: 'Salário / Rendimento',
    icon: 'Landmark',
    color: '#10B981',
    isRecurring: true,
  },
  {
    name: 'Bolsa / Subsídio',
    icon: 'GraduationCap',
    color: '#6366F1',
    isRecurring: true,
  },
  {
    name: 'Ajuda / Extra',
    icon: 'Gift',
    color: '#EC4899',
    isRecurring: false,
  },
] as const;

const INCOME_ICONS = [
  { key: 'Smartphone', label: 'MB WAY' },
  { key: 'CreditCard', label: 'Transferência' },
  { key: 'Landmark', label: 'Salário' },
  { key: 'GraduationCap', label: 'Bolsa' },
  { key: 'Wallet', label: 'Dinheiro' },
  { key: 'Gift', label: 'Extra' },
  { key: 'Sparkles', label: 'Outro' },
] as const;

const INCOME_COLORS = ['#10B981', '#0071E3', '#6366F1', '#EC4899', '#F59E0B', '#06B6D4'];

export function IncomeManagerModal({
  open,
  onClose,
  defaultAccountId = null,
  startInCreateMode = false,
}: IncomeManagerModalProps) {
  const { household, monthIncomes, bankAccounts, selectedMonth, repo, showToast } = useApp();

  const [editingEntry, setEditingEntry] = useState<IncomeEntry | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [monthKey, setMonthKey] = useState(selectedMonth);
  const [endMonth, setEndMonth] = useState('');
  const [accountId, setAccountId] = useState<string | null>(null);
  const [creditCardBalance, setCreditCardBalance] = useState(true);
  const [icon, setIcon] = useState('Smartphone');
  const [color, setColor] = useState('#10B981');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEditingEntry(null);
    setShowForm(startInCreateMode || monthIncomes.length === 0);
    setMonthKey(selectedMonth);
    setEndMonth('');
    setName(startInCreateMode ? 'Transferência MB WAY' : '');
    setAmount('');
    setIsRecurring(false);
    setAccountId(defaultAccountId ?? bankAccounts[0]?.id ?? null);
    setCreditCardBalance(true);
    setIcon('Smartphone');
    setColor('#10B981');
    setNotes('');
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedMonth, defaultAccountId, startInCreateMode]);

  if (!open || !household) return null;

  const accountMap = new Map(bankAccounts.map((a) => [a.id, a]));
  const monthTotal = monthIncomes.reduce((sum, i) => sum + i.amount, 0);
  const monthLabel = formatMonthLabel(selectedMonth);

  const applyPreset = (preset: (typeof INCOME_PRESETS)[number]) => {
    setEditingEntry(null);
    setName(preset.name);
    setIcon(preset.icon);
    setColor(preset.color);
    setIsRecurring(preset.isRecurring);
    setMonthKey(selectedMonth);
    setEndMonth('');
    setShowForm(true);
  };

  const startEdit = (entry: IncomeEntry) => {
    setEditingEntry(entry);
    setName(entry.name);
    setAmount(String(entry.amount).replace('.', ','));
    setIsRecurring(entry.isRecurring);
    setMonthKey(entry.monthKey);
    setEndMonth(entry.endMonth ?? '');
    setAccountId(entry.accountId ?? null);
    setCreditCardBalance(false);
    setIcon(entry.icon);
    setColor(entry.color);
    setNotes(entry.notes);
    setShowForm(true);
  };

  const resetToCreate = () => {
    setEditingEntry(null);
    setName('');
    setAmount('');
    setIsRecurring(false);
    setMonthKey(selectedMonth);
    setEndMonth('');
    setAccountId(defaultAccountId ?? bankAccounts[0]?.id ?? null);
    setCreditCardBalance(true);
    setIcon('Smartphone');
    setColor('#10B981');
    setNotes('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Dá um nome à entrada (ex: Salário, MB WAY, Depósito).', 'error');
      return;
    }

    const parsed = parseCurrencyInput(amount);
    if (parsed === null || parsed <= 0) {
      showToast('Indica um valor válido superior a 0 €.', 'error');
      return;
    }

    if (isRecurring && endMonth && endMonth < monthKey) {
      showToast('O mês de fim não pode ser anterior ao mês de início.', 'error');
      return;
    }

    const shouldCredit = !editingEntry && Boolean(accountId) && creditCardBalance;

    setSaving(true);
    try {
      await repo.saveIncome(
        household.id,
        {
          name: trimmed,
          amount: parsed,
          isRecurring,
          monthKey: monthKey || selectedMonth,
          endMonth: isRecurring && endMonth ? endMonth : null,
          icon,
          color,
          notes,
          accountId,
        },
        editingEntry?.id,
        { applyToAccount: shouldCredit }
      );
      if (household.monthlyBudget) {
        await repo.updateHousehold(household.id, { monthlyBudget: null }).catch(() => {});
      }
      const targetAccName = accountId ? accountMap.get(accountId)?.name : null;
      showToast(
        editingEntry
          ? 'Entrada atualizada!'
          : shouldCredit && targetAccName
          ? `+${formatEuro(parsed)} adicionados a ${targetAccName}!`
          : `"${trimmed}" registada (+${formatEuro(parsed)})!`
      );
      if (startInCreateMode) {
        onClose();
      } else {
        setShowForm(false);
        setEditingEntry(null);
      }
    } catch (err) {
      console.error(err);
      showToast('Não foi possível guardar esta entrada.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: IncomeEntry) => {
    const acc = entry.accountId ? accountMap.get(entry.accountId) : null;
    const extraHint = acc
      ? `\n\nO valor (${formatEuro(entry.amount)}) também será descontado do saldo de ${acc.name}.`
      : '';
    if (!window.confirm(`Eliminar "${entry.name}" (${formatEuro(entry.amount)})?${extraHint}`)) {
      return;
    }
    setSaving(true);
    try {
      await repo.deleteIncome(
        household.id,
        entry.id,
        acc
          ? { reverseAccount: { accountId: acc.id, amount: entry.amount } }
          : undefined
      );
      showToast(`"${entry.name}" removida.`, 'info');
      if (editingEntry?.id === entry.id) {
        setEditingEntry(null);
        setShowForm(false);
      }
    } catch (err) {
      console.error(err);
      showToast('Não foi possível eliminar a entrada.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Receber Dinheiro · MB WAY & Entradas"
      subtitle={`Regista salário, transferências MB WAY, depósitos ou extras em ${monthLabel}`}
      maxWidthClass="sm:max-w-lg"
    >
      <div className="space-y-4">
        {/* Resumo do disponível no mês */}
        <div className="rounded-2xl bg-[#F5F5F7] p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#86868B]">
              Entradas em {monthLabel}
            </p>
            <p className="text-[26px] font-semibold text-emerald-700 tabular-nums money-sensitive leading-tight mt-0.5">
              +{formatEuro(monthTotal)}
            </p>
          </div>
          {!showForm && (
            <button
              type="button"
              onClick={resetToCreate}
              className="h-9 px-3.5 rounded-xl bg-[#28A745] hover:bg-[#23963D] text-white text-[13px] font-medium inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span>Nova Entrada</span>
            </button>
          )}
        </div>

        {/* Lista de entradas ativas neste mês */}
        {monthIncomes.length > 0 && !showForm && (
          <div className="space-y-2">
            {monthIncomes.map((inc) => {
              const linkedAcc = inc.accountId ? accountMap.get(inc.accountId) : null;
              return (
                <div
                  key={inc.id}
                  className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-[#F5F5F7]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${inc.color}1E`, color: inc.color }}
                    >
                      <CategoryIcon
                        name={inc.icon}
                        className="w-4 h-4"
                        style={{ color: inc.color }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                          {inc.name}
                        </p>
                        {linkedAcc && (
                          <span
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md text-white"
                            style={{ backgroundColor: linkedAcc.colorFrom }}
                          >
                            {linkedAcc.name}
                          </span>
                        )}
                        {inc.isRecurring && (
                          <span className="inline-flex items-center gap-0.5 text-[10.5px] font-medium px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                            <Repeat className="w-2.5 h-2.5" />
                            Mensal
                          </span>
                        )}
                      </div>
                      {inc.notes && (
                        <p className="text-[11.5px] text-[#6E6E73] truncate">{inc.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[14.5px] font-semibold text-emerald-700 tabular-nums money-sensitive mr-1">
                      +{formatEuro(inc.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => startEdit(inc)}
                      aria-label={`Editar ${inc.name}`}
                      className="w-8 h-8 rounded-xl bg-white hover:bg-[#FAFAFC] text-[#6E6E73] hover:text-[#1D1D1F] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDelete(inc)}
                      aria-label={`Eliminar ${inc.name}`}
                      className="w-8 h-8 rounded-xl hover:bg-red-50 text-[#86868B] hover:text-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Formulário de criação / edição */}
        {showForm && (
          <form onSubmit={handleSubmit} className="space-y-4 animate-fade-in">
            {!editingEntry && (
              <div className="space-y-1.5">
                <p className="text-[11.5px] font-medium text-[#6E6E73] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#0071E3]" />
                  <span>Tipo de entrada:</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {INCOME_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={`px-2.5 py-1.5 rounded-xl text-[12px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
                        name === preset.name
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                          : 'bg-[#F5F5F7] hover:bg-[#ECECF0] border-transparent text-[#1D1D1F]'
                      }`}
                    >
                      <CategoryIcon
                        name={preset.icon}
                        className="w-3.5 h-3.5"
                        style={{ color: preset.color }}
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Cartão onde entra o dinheiro */}
            <CardSelector
              value={accountId}
              onChange={setAccountId}
              label="Cartão / Conta que recebe o dinheiro"
              noneLabel="Só orçamento (sem cartão)"
            />

            {!editingEntry && accountId && (
              <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 cursor-pointer">
                <span className="text-[12.5px] font-medium text-emerald-800">
                  Somar automaticamente ao saldo de{' '}
                  <strong>{accountMap.get(accountId)?.name}</strong>
                </span>
                <input
                  type="checkbox"
                  checked={creditCardBalance}
                  onChange={(e) => setCreditCardBalance(e.target.checked)}
                  className="w-4 h-4 accent-[#28A745] cursor-pointer shrink-0"
                />
              </label>
            )}

            {/* Nome + Valor */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7 space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[#6E6E73]">
                  Descrição / Origem
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Salário, MB WAY, Depósito..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14.5px]"
                />
              </div>

              <div className="sm:col-span-5 space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[#6E6E73]">Valor (€)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  autoFocus
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                  placeholder="Ex: 50,00"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[16px] font-semibold tabular-nums"
                />
              </div>
            </div>

            {/* Recorrência */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsRecurring(false)}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  !isRecurring
                    ? 'border-[#0071E3] bg-[#0071E3]/[0.08]'
                    : 'border-black/[0.06] bg-[#F5F5F7]'
                }`}
              >
                <p className="text-[13px] font-semibold text-[#1D1D1F]">Só neste mês</p>
                <p className="text-[11px] text-[#6E6E73] mt-0.5">
                  MB WAY / depósito pontual
                </p>
              </button>

              <button
                type="button"
                onClick={() => setIsRecurring(true)}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  isRecurring
                    ? 'border-[#0071E3] bg-[#0071E3]/[0.08]'
                    : 'border-black/[0.06] bg-[#F5F5F7]'
                }`}
              >
                <p className="text-[13px] font-semibold text-[#1D1D1F]">Todos os meses</p>
                <p className="text-[11px] text-[#6E6E73] mt-0.5">
                  Repete automaticamente (salário, bolsa)
                </p>
              </button>
            </div>

            {isRecurring && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-[12px] font-medium text-[#6E6E73]">
                    A partir de
                  </label>
                  <MonthPicker value={monthKey} onChange={setMonthKey} />
                </div>
                <div className="space-y-1">
                  <label className="block text-[12px] font-medium text-[#6E6E73]">
                    Até (opcional)
                  </label>
                  <MonthPicker
                    value={endMonth}
                    onChange={setEndMonth}
                    optional
                    emptyLabel="Sem data de fim"
                    preferFuture
                  />
                </div>
              </div>
            )}

            {/* Ícone & Cor compactos */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                {INCOME_ICONS.map((it) => {
                  const active = icon === it.key;
                  return (
                    <button
                      key={it.key}
                      type="button"
                      title={it.label}
                      onClick={() => setIcon(it.key)}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer ${
                        active
                          ? 'bg-[#0071E3]/15 ring-2 ring-[#0071E3]'
                          : 'bg-[#F5F5F7] hover:bg-[#E8E8ED]'
                      }`}
                    >
                      <CategoryIcon
                        name={it.key}
                        className="w-4 h-4"
                        style={{ color: active ? color : '#6E6E73' }}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                {INCOME_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    aria-label={`Cor ${hex}`}
                    className={`w-5 h-5 rounded-full cursor-pointer ${
                      color === hex ? 'scale-125 ring-2 ring-offset-1 ring-[#1D1D1F]' : 'opacity-80'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <input
              type="text"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nota opcional (ex: De quem veio o MB WAY...)"
              className="w-full px-3.5 py-2 rounded-xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[13.5px]"
            />

            <div className="flex gap-2 pt-1">
              {monthIncomes.length > 0 && !startInCreateMode && (
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingEntry(null);
                  }}
                  className="flex-1 h-10 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[13.5px] font-medium cursor-pointer"
                >
                  Voltar
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-11 rounded-2xl bg-[#28A745] hover:bg-[#23963D] text-white text-[14px] font-medium shadow-sm disabled:opacity-60 cursor-pointer"
              >
                {saving
                  ? 'A guardar...'
                  : editingEntry
                  ? 'Guardar Alterações'
                  : 'Registar Entrada'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
