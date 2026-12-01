import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { detectBrandFromName } from '../../lib/brandLogos';
import { AVAILABLE_CATEGORY_COLORS, AVAILABLE_CATEGORY_ICONS } from '../../lib/defaults';
import { parseCurrencyInput } from '../../lib/format';
import type { QuickTemplate } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';
import { CategoryIcon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { CardSelector } from '../wallet/CardSelector';

interface QuickTemplateModalProps {
  open: boolean;
  onClose: () => void;
  templateToEdit: QuickTemplate | null;
}

export function QuickTemplateModal({
  open,
  onClose,
  templateToEdit,
}: QuickTemplateModalProps) {
  const { household, categories, quickTemplates, repo, showToast } = useApp();

  const [name, setName] = useState('');
  const [icon, setIcon] = useState('Fuel');
  const [color, setColor] = useState('#10B981');
  const [categoryId, setCategoryId] = useState('');
  const [defaultAmount, setDefaultAmount] = useState('');
  const [isVariable, setIsVariable] = useState(false);
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [accountId, setAccountId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const editId = templateToEdit?.id ?? null;
  const detectedBrand = useMemo(() => detectBrandFromName(name), [name]);

  useEffect(() => {
    if (!open) return;
    if (templateToEdit) {
      setName(templateToEdit.name);
      setIcon(templateToEdit.icon);
      setColor(templateToEdit.color);
      setCategoryId(templateToEdit.categoryId);
      setDefaultAmount(
        templateToEdit.defaultAmount > 0 ? String(templateToEdit.defaultAmount).replace('.', ',') : ''
      );
      setIsVariable(templateToEdit.isVariable);
      setMonthlyLimit(
        templateToEdit.monthlyLimit ? String(templateToEdit.monthlyLimit).replace('.', ',') : ''
      );
      setAccountId(templateToEdit.accountId ?? null);
    } else {
      setName('');
      setIcon('Coffee');
      setColor('#0071E3');
      setCategoryId('');
      setDefaultAmount('');
      setIsVariable(false);
      setMonthlyLimit('');
      setAccountId(null);
    }
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editId]);

  if (!open || !household) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Dá um nome ao atalho (ex: Gasolina, Café, Uber).', 'error');
      return;
    }

    const parsedAmount = defaultAmount.trim() ? parseCurrencyInput(defaultAmount) : 0;
    if (!isVariable && (parsedAmount === null || parsedAmount <= 0)) {
      showToast('Para um atalho de 1 toque fixo, indica um valor superior a 0 €.', 'error');
      return;
    }

    const parsedLimit = monthlyLimit.trim() ? parseCurrencyInput(monthlyLimit) : null;
    if (monthlyLimit.trim() && (parsedLimit === null || parsedLimit <= 0)) {
      showToast('O limite mensal deve ser um valor válido superior a 0 €.', 'error');
      return;
    }

    setSaving(true);
    try {
      await repo.saveQuickTemplate(
        household.id,
        {
          name: trimmed,
          icon,
          color,
          categoryId,
          defaultAmount: parsedAmount && parsedAmount > 0 ? parsedAmount : 0,
          isVariable,
          monthlyLimit: parsedLimit && parsedLimit > 0 ? parsedLimit : null,
          sortOrder: templateToEdit ? templateToEdit.sortOrder : quickTemplates.length,
          accountId,
        },
        templateToEdit?.id
      );
      showToast(templateToEdit ? 'Atalho atualizado!' : 'Novo atalho criado!');
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível guardar o atalho.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!templateToEdit) return;
    if (
      !window.confirm(
        `Eliminar o atalho "${templateToEdit.name}"? (Os gastos já registados no mês mantêm-se no histórico.)`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      await repo.deleteQuickTemplate(household.id, templateToEdit.id);
      showToast('Atalho eliminado.', 'info');
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível eliminar o atalho.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={templateToEdit ? 'Editar Atalho Rápido' : 'Novo Atalho Rápido'}
      subtitle="Cria botões de 1 toque para compras do dia a dia"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Nome + Preview (com deteção automática de logo de marca!) */}
        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">Nome do atalho</label>
          <div className="flex items-center gap-2.5">
            <BrandAvatar
              billName={name}
              categoryIcon={icon}
              categoryColor={color}
              size="md"
            />
            <input
              type="text"
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Uber, Continente, Gasolina, Café..."
              className="flex-1 px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[15px]"
            />
          </div>
          {detectedBrand && (
            <p className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#0071E3] pl-1">
              <Sparkles className="w-3 h-3" />
              <span>Logo automático detetado: {detectedBrand.label}</span>
            </p>
          )}
        </div>

        {/* Tipo: 1 Toque Fixo vs Valor Variável */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setIsVariable(false)}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
              !isVariable
                ? 'border-[#0071E3] bg-[#0071E3]/[0.08]'
                : 'border-black/[0.06] bg-[#F5F5F7]'
            }`}
          >
            <p className="text-[13.5px] font-semibold text-[#1D1D1F]">1 Toque Instantâneo</p>
            <p className="text-[11.5px] text-[#6E6E73] mt-0.5">
              Preço fixo (ex: Café 1,20 €, Ginásio 5 €)
            </p>
          </button>

          <button
            type="button"
            onClick={() => setIsVariable(true)}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
              isVariable
                ? 'border-[#0071E3] bg-[#0071E3]/[0.08]'
                : 'border-black/[0.06] bg-[#F5F5F7]'
            }`}
          >
            <p className="text-[13.5px] font-semibold text-[#1D1D1F]">Pedir Valor ao Tocar</p>
            <p className="text-[11.5px] text-[#6E6E73] mt-0.5">
              Valor varia (ex: Gasolina, Supermercado)
            </p>
          </button>
        </div>

        {/* Valor padrão + Limite mensal opcional */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-[#6E6E73]">
              {isVariable ? 'Valor sugerido (€ · opcional)' : 'Valor por toque (€)'}
            </label>
            <input
              type="text"
              inputMode="decimal"
              required={!isVariable}
              value={defaultAmount}
              onChange={(e) => setDefaultAmount(e.target.value)}
              placeholder={isVariable ? 'Ex: 40,00' : 'Ex: 5,00'}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[15px] tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-[#6E6E73]">
              Limite mensal (€ · opcional)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={monthlyLimit}
              onChange={(e) => setMonthlyLimit(e.target.value)}
              placeholder="Ex: 60,00"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[15px] tabular-nums"
            />
          </div>
        </div>

        {/* Categoria associada (opcional, para agrupar no gráfico) */}
        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">
            Associar a categoria (opcional)
          </label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14.5px] text-[#1D1D1F]"
          >
            <option value="">Mostrar isolado pelo nome do atalho</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Cartão associado ao atalho (deduz ao tocar!) */}
        <CardSelector
          value={accountId}
          onChange={setAccountId}
          label="Cartão habitual deste atalho (deduz automaticamente)"
          noneLabel="Não deduzir de cartão"
        />

        {/* Cor */}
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

        {/* Ícone */}
        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">Ícone</label>
          <div className="grid grid-cols-7 gap-1.5 max-h-36 overflow-y-auto p-1">
            {AVAILABLE_CATEGORY_ICONS.map((item) => {
              const selected = icon === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={item.label}
                  onClick={() => setIcon(item.key)}
                  className={`h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#0071E3]/15 ring-2 ring-[#0071E3]'
                      : 'bg-[#F5F5F7] hover:bg-[#E8E8ED]'
                  }`}
                >
                  <CategoryIcon
                    name={item.key}
                    className="w-4 h-4"
                    style={{ color: selected ? color : '#6E6E73' }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Ações */}
        <div className="flex items-center gap-2 pt-2">
          {templateToEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={handleDelete}
              className="h-11 px-3.5 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 text-[13.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
            {saving ? 'A guardar...' : templateToEdit ? 'Guardar' : 'Criar Atalho'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
