import React, { useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AVAILABLE_CATEGORY_COLORS, AVAILABLE_CATEGORY_ICONS } from '../../lib/defaults';
import { formatEuro, parseCurrencyInput } from '../../lib/format';
import type { Category } from '../../types';
import { CategoryIcon } from '../ui/Icon';
import { Modal } from '../ui/Modal';

interface CategoriesModalProps {
  open: boolean;
  onClose: () => void;
}

export function CategoriesModal({ open, onClose }: CategoriesModalProps) {
  const { household, categories, bills, repo, showToast } = useApp();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>('Tag');
  const [color, setColor] = useState<string>(AVAILABLE_CATEGORY_COLORS[0]);
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [saving, setSaving] = useState(false);

  if (!household) return null;

  const startCreate = () => {
    setEditingId(null);
    setName('');
    setIcon('Tag');
    setColor(AVAILABLE_CATEGORY_COLORS[categories.length % AVAILABLE_CATEGORY_COLORS.length]);
    setMonthlyBudget('');
    setShowForm(true);
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setMonthlyBudget(
      cat.monthlyBudget && cat.monthlyBudget > 0
        ? String(cat.monthlyBudget).replace('.', ',')
        : ''
    );
    setShowForm(true);
  };

  const cancelForm = () => {
    setShowForm(false);
    setEditingId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parsedBudget = monthlyBudget.trim() ? parseCurrencyInput(monthlyBudget) : null;
    if (monthlyBudget.trim() && (parsedBudget === null || parsedBudget <= 0)) {
      showToast('O orçamento mensal deve ser um valor válido superior a 0 €.', 'error');
      return;
    }
    setSaving(true);
    try {
      const existing = categories.find((c) => c.id === editingId);
      await repo.saveCategory(
        household.id,
        {
          name: name.trim(),
          icon,
          color,
          sortOrder: existing ? existing.sortOrder : categories.length,
          isDefault: existing ? existing.isDefault : false,
          monthlyBudget: parsedBudget && parsedBudget > 0 ? parsedBudget : null,
        },
        editingId ?? undefined
      );
      showToast(editingId ? 'Categoria atualizada.' : 'Categoria criada.');
      cancelForm();
    } catch (err) {
      console.error(err);
      showToast('Erro ao guardar categoria.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    const linkedBills = bills.filter((b) => b.categoryId === cat.id).length;
    const msg =
      linkedBills > 0
        ? `A categoria "${cat.name}" está associada a ${linkedBills} conta(s). Tens a certeza que queres apagá-la?`
        : `Apagar a categoria "${cat.name}"?`;

    if (!window.confirm(msg)) return;
    try {
      await repo.deleteCategory(household.id, cat.id);
      showToast('Categoria eliminada.', 'info');
      if (editingId === cat.id) cancelForm();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível eliminar a categoria.', 'error');
    }
  };

  const hasSubscriptions = categories.some(
    (c) =>
      c.name
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') === 'subscricoes'
  );

  const hasHealth = categories.some((c) => {
    const n = c.name
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return n.includes('saude') || n.includes('farmacia');
  });

  const handleQuickAddSubscriptions = async () => {
    setSaving(true);
    try {
      await repo.saveCategory(household.id, {
        name: 'Subscrições',
        icon: 'Tv',
        color: '#EC4899',
        sortOrder: categories.length,
        isDefault: true,
      });
      showToast('Categoria "Subscrições" adicionada!');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível criar a categoria.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAddHealth = async () => {
    setSaving(true);
    try {
      await repo.saveCategory(household.id, {
        name: 'Saúde & Farmácia',
        icon: 'Pill',
        color: '#06B6D4',
        sortOrder: categories.length,
        isDefault: true,
      });
      showToast('Categoria "Saúde & Farmácia" adicionada!');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível criar a categoria.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Categorias"
      subtitle="Personaliza nomes, ícones e cores das tuas despesas"
    >
      <div className="space-y-4">
        {showForm ? (
          <form onSubmit={handleSubmit} className="space-y-4 animate-fade-in">
            {/* Pré-visualização */}
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#F5F5F7]">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${color}1F`, color }}
              >
                <CategoryIcon name={icon} className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[#1D1D1F] truncate">
                  {name.trim() || 'Nova Categoria'}
                </p>
                <p className="text-[12px] text-[#6E6E73]">Pré-visualização</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                  Nome da categoria
                </label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Subscrições, Saúde, Ginásio..."
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[15px]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                  Orçamento mensal (€ · opcional)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                  placeholder="Ex: 80,00"
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[15px] tabular-nums"
                />
              </div>
            </div>

            {/* Cor */}
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-2 ml-1">
                Cor
              </label>
              <div className="flex flex-wrap gap-2.5">
                {AVAILABLE_CATEGORY_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                      color === hex ? 'scale-110 ring-2 ring-offset-2 ring-[#1D1D1F]' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Cor ${hex}`}
                  >
                    {color === hex && <Check className="w-4 h-4 text-white" strokeWidth={2.5} />}
                  </button>
                ))}
              </div>
            </div>

            {/* Ícone */}
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-2 ml-1">
                Ícone
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {AVAILABLE_CATEGORY_ICONS.map((item) => {
                  const selected = icon === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setIcon(item.key)}
                      title={item.label}
                      className={`h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer border ${
                        selected
                          ? 'border-transparent text-white shadow-xs'
                          : 'bg-[#F5F5F7] border-transparent text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                      style={selected ? { backgroundColor: color } : undefined}
                    >
                      <CategoryIcon name={item.key} className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={cancelForm}
                className="flex-1 py-2.5 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[14px] font-medium transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="flex-1 py-2.5 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-50 text-white text-[14px] font-medium transition-colors cursor-pointer"
              >
                {saving ? 'A guardar...' : editingId ? 'Guardar' : 'Criar categoria'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={startCreate}
                className="flex-1 py-3 rounded-2xl bg-[#0071E3]/10 hover:bg-[#0071E3]/15 text-[#0071E3] font-medium text-[14px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                <span>Nova Categoria</span>
              </button>

              {!hasSubscriptions && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleQuickAddSubscriptions}
                  className="py-3 px-4 rounded-2xl bg-[#EC4899]/10 hover:bg-[#EC4899]/15 text-[#EC4899] font-medium text-[13.5px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CategoryIcon name="Tv" className="w-4 h-4" />
                  <span>+ Subscrições</span>
                </button>
              )}

              {!hasHealth && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleQuickAddHealth}
                  className="py-3 px-4 rounded-2xl bg-[#06B6D4]/12 hover:bg-[#06B6D4]/20 text-[#0891B2] font-medium text-[13.5px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CategoryIcon name="Pill" className="w-4 h-4" />
                  <span>+ Saúde & Farmácia</span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              {categories.map((cat) => {
                const count = bills.filter((b) => b.categoryId === cat.id && b.isActive).length;
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#F5F5F7]/80 hover:bg-[#F5F5F7] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${cat.color}1F`, color: cat.color }}
                      >
                        <CategoryIcon name={cat.icon} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14.5px] font-medium text-[#1D1D1F] truncate">
                          {cat.name}
                        </p>
                        <p className="text-[12px] text-[#6E6E73] tabular-nums">
                          {count} {count === 1 ? 'conta ativa' : 'contas ativas'}
                          {cat.monthlyBudget && cat.monthlyBudget > 0 && (
                            <>
                              {' · Orçamento: '}
                              <span className="money-sensitive inline-block">
                                {formatEuro(cat.monthlyBudget)}/mês
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(cat)}
                        aria-label={`Editar ${cat.name}`}
                        className="w-8 h-8 rounded-xl hover:bg-white text-[#6E6E73] hover:text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat)}
                        aria-label={`Apagar ${cat.name}`}
                        className="w-8 h-8 rounded-xl hover:bg-red-50 text-[#6E6E73] hover:text-red-600 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
