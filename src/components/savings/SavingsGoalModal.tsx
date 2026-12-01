import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AVAILABLE_CATEGORY_COLORS, AVAILABLE_GOAL_ICONS } from '../../lib/defaults';
import { parseCurrencyInput } from '../../lib/format';
import type { SavingsGoal } from '../../types';
import { CategoryIcon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { MonthPicker } from '../ui/MonthPicker';

interface SavingsGoalModalProps {
  open: boolean;
  onClose: () => void;
  goalToEdit: SavingsGoal | null;
}

export function SavingsGoalModal({ open, onClose, goalToEdit }: SavingsGoalModalProps) {
  const { household, repo, showToast } = useApp();

  const [name, setName] = useState('');
  const [icon, setIcon] = useState('PiggyBank');
  const [color, setColor] = useState('#0071E3');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetMonth, setTargetMonth] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const editId = goalToEdit?.id ?? null;

  useEffect(() => {
    if (!open) return;
    if (goalToEdit) {
      setName(goalToEdit.name);
      setIcon(goalToEdit.icon);
      setColor(goalToEdit.color);
      setTargetAmount(String(goalToEdit.targetAmount).replace('.', ','));
      setCurrentAmount(
        goalToEdit.currentAmount > 0 ? String(goalToEdit.currentAmount).replace('.', ',') : '0'
      );
      setTargetMonth(goalToEdit.targetMonth ?? '');
      setNotes(goalToEdit.notes ?? '');
    } else {
      setName('');
      setIcon('PiggyBank');
      setColor('#0071E3');
      setTargetAmount('');
      setCurrentAmount('0');
      setTargetMonth('');
      setNotes('');
    }
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editId]);

  if (!open || !household) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Dá um nome ao mealheiro (ex: Férias, Revisão do Carro).', 'error');
      return;
    }

    const parsedTarget = parseCurrencyInput(targetAmount);
    if (parsedTarget === null || parsedTarget <= 0) {
      showToast('Indica um objetivo válido superior a 0 €.', 'error');
      return;
    }

    const parsedCurrent = currentAmount.trim() ? parseCurrencyInput(currentAmount) : 0;
    if (parsedCurrent === null || parsedCurrent < 0) {
      showToast('Indica um valor já poupado válido (0 ou superior).', 'error');
      return;
    }

    setSaving(true);
    try {
      await repo.saveSavingsGoal(
        household.id,
        {
          name: trimmed,
          icon,
          color,
          targetAmount: parsedTarget,
          currentAmount: parsedCurrent,
          targetMonth: targetMonth || null,
          notes,
        },
        goalToEdit?.id
      );
      showToast(goalToEdit ? 'Mealheiro atualizado!' : 'Novo mealheiro criado!');
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível guardar o mealheiro.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!goalToEdit) return;
    if (!window.confirm(`Eliminar o mealheiro "${goalToEdit.name}"?`)) return;
    setSaving(true);
    try {
      await repo.deleteSavingsGoal(household.id, goalToEdit.id);
      showToast('Mealheiro eliminado.', 'info');
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível eliminar o mealheiro.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goalToEdit ? 'Editar Mealheiro' : 'Novo Mealheiro'}
      subtitle="Define uma meta de poupança e acompanha o progresso"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">Nome do objetivo</label>
          <div className="flex items-center gap-2.5">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${color}1C`, color }}
            >
              <CategoryIcon name={icon} className="w-5 h-5" style={{ color }} />
            </div>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Férias, Revisão Alfa Romeo, Fundo Emergência..."
              className="flex-1 px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[15px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-[#6E6E73]">Objetivo (€)</label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="Ex: 1500,00"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[15px] tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-[#6E6E73]">
              Já poupado (€)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={currentAmount}
              onChange={(e) => setCurrentAmount(e.target.value)}
              placeholder="0,00"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[15px] tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">
            Mês alvo (opcional — calcula quanto poupar por mês)
          </label>
          <MonthPicker
            value={targetMonth}
            onChange={setTargetMonth}
            optional
            emptyLabel="Sem data limite"
            preferFuture
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">Cor</label>
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_CATEGORY_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                aria-label={`Cor ${hex}`}
                className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                  color === hex ? 'scale-115 ring-2 ring-offset-2 ring-[#1D1D1F]' : 'opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">Ícone</label>
          <div className="grid grid-cols-5 gap-2">
            {AVAILABLE_GOAL_ICONS.map((item) => {
              const selected = icon === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setIcon(item.key)}
                  className={`py-2 px-1 rounded-xl flex flex-col items-center gap-1 text-[11px] font-medium transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#0071E3]/15 ring-2 ring-[#0071E3] text-[#1D1D1F]'
                      : 'bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#6E6E73]'
                  }`}
                >
                  <CategoryIcon
                    name={item.key}
                    className="w-4 h-4"
                    style={{ color: selected ? color : '#6E6E73' }}
                  />
                  <span className="truncate max-w-full">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">Notas (opcional)</label>
          <input
            type="text"
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Conta poupança separada / Revolut Vault"
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14px]"
          />
        </div>

        <div className="flex items-center gap-2 pt-2">
          {goalToEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={handleDelete}
              className="h-11 px-3.5 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 text-[13.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Eliminar</span>
            </button>
          )}
          <div className="flex-1" />
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-11 px-5 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[14px] font-medium shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'A guardar...' : goalToEdit ? 'Guardar' : 'Criar Mealheiro'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
