import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Info, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { detectBrandFromName } from '../../lib/brandLogos';
import { formatEuro, parseCurrencyInput } from '../../lib/format';
import type { QuickTemplate } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';
import { CategoryIcon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { CardSelector } from '../wallet/CardSelector';

interface QuickAmountModalProps {
  open: boolean;
  template: QuickTemplate | null; // null = gasto avulso (sem atalho)
  initialPreset?: {
    name?: string;
    amount?: number | null;
    accountId?: string | null;
  } | null;
  onClose: () => void;
}

const PRESET_CHIPS_BY_ICON: Record<string, number[]> = {
  Fuel: [20, 30, 40, 50, 60],
  ShoppingCart: [10, 20, 35, 50, 75],
  Utensils: [8, 12, 18, 25, 40],
  Coffee: [1, 1.2, 2, 3.5, 5],
  Cigarette: [4.8, 5, 5.2, 10],
  Pill: [5, 10, 15, 25, 40],
  HeartPulse: [15, 30, 50, 75, 100],
};

const AVULSO_QUICK_TYPES = [
  { name: 'Farmácia / Medicamentos', icon: 'Pill', color: '#06B6D4', matchCat: 'saude' },
  { name: 'Médico / Saúde', icon: 'HeartPulse', color: '#EF4444', matchCat: 'saude' },
  { name: 'Supermercado', icon: 'ShoppingCart', color: '#3B82F6', matchCat: 'super' },
  { name: 'Estacionamento / Portagem', icon: 'Car', color: '#10B981', matchCat: 'carro' },
  { name: 'Compras / Roupa', icon: 'Sparkles', color: '#8B5CF6', matchCat: 'outros' },
  { name: 'Prenda / Extra', icon: 'Gift', color: '#EC4899', matchCat: 'outros' },
] as const;

function toLocalDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getYesterdayDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toLocalDateInputValue(d);
}

function normalizeStr(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function QuickAmountModal({
  open,
  template,
  initialPreset = null,
  onClose,
}: QuickAmountModalProps) {
  const { household, categories, selectedMonth, repo, showToast } = useApp();

  const [customName, setCustomName] = useState('');
  const [customIcon, setCustomIcon] = useState('Sparkles');
  const [customColor, setCustomColor] = useState('#0071E3');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [dateStr, setDateStr] = useState(() => toLocalDateInputValue(new Date()));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const todayStr = toLocalDateInputValue(new Date());
  const yesterdayStr = getYesterdayDateStr();
  const detectedBrand = useMemo(
    () => detectBrandFromName(template ? template.name : customName),
    [template, customName]
  );

  useEffect(() => {
    if (!open) return;
    setCustomName(template?.name ?? initialPreset?.name ?? '');
    setCustomIcon(template?.icon ?? 'Sparkles');
    setCustomColor(template?.color ?? '#0071E3');
    setCategoryId(template?.categoryId ?? '');
    setAccountId(template?.accountId ?? initialPreset?.accountId ?? null);
    const seedAmount =
      template && template.defaultAmount > 0
        ? template.defaultAmount
        : initialPreset?.amount && initialPreset.amount > 0
        ? initialPreset.amount
        : null;
    setAmountInput(seedAmount ? String(seedAmount).replace('.', ',') : '');
    // Se estiver a ver o mês atual, sugere hoje; caso contrário, dia 1 do mês selecionado
    const nowMk = todayStr.slice(0, 7);
    setDateStr(selectedMonth === nowMk ? todayStr : `${selectedMonth}-01`);
    setNotes('');
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, template?.id, initialPreset?.name, initialPreset?.amount, initialPreset?.accountId]);

  if (!open || !household) return null;

  const activeIcon = template?.icon ?? customIcon;
  const chips = PRESET_CHIPS_BY_ICON[activeIcon] || [5, 10, 20, 30, 50];

  const isHealthPurchase =
    activeIcon === 'Pill' ||
    activeIcon === 'HeartPulse' ||
    normalizeStr(template?.name ?? customName).includes('farmac') ||
    normalizeStr(template?.name ?? customName).includes('medicament') ||
    normalizeStr(template?.name ?? customName).includes('saude');

  const applyAvulsoPreset = (preset: (typeof AVULSO_QUICK_TYPES)[number]) => {
    setCustomName(preset.name);
    setCustomIcon(preset.icon);
    setCustomColor(preset.color);

    const matchedCat = categories.find((c) => {
      const n = normalizeStr(c.name);
      if (preset.matchCat === 'saude') return n.includes('saude') || n.includes('farmac');
      return n.includes(preset.matchCat);
    });
    if (matchedCat) setCategoryId(matchedCat.id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = (template ? template.name : customName).trim();
    if (!finalName) {
      showToast('Escreve o nome do gasto (ex: Farmácia, Medicamentos).', 'error');
      return;
    }

    const parsed = parseCurrencyInput(amountInput);
    if (parsed === null || parsed <= 0) {
      showToast('Indica um valor válido em euros.', 'error');
      return;
    }

    // Constrói a data exata escolhida + monthKey correspondente (suporta "Ontem" noutro mês!)
    let spentDate = new Date();
    let targetMonthKey = selectedMonth;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      const [y, m, d] = dateStr.split('-').map(Number);
      const now = new Date();
      const isToday = dateStr === todayStr;
      spentDate = isToday
        ? now
        : new Date(y, m - 1, d, 12, 0, 0);
      targetMonthKey = dateStr.slice(0, 7);
    }

    setSaving(true);
    try {
      const createdId = await repo.addQuickExpense(household.id, {
        templateId: template?.id ?? null,
        name: finalName,
        icon: template?.icon ?? customIcon,
        color: template?.color ?? customColor,
        categoryId: template ? template.categoryId : categoryId,
        amount: parsed,
        monthKey: targetMonthKey,
        spentAt: spentDate,
        notes,
        accountId,
      });

      const dateHint =
        dateStr === yesterdayStr
          ? ' (ontem)'
          : dateStr !== todayStr
          ? ` (${dateStr.split('-').reverse().join('/')})`
          : '';

      showToast(`${finalName} registado: ${formatEuro(parsed)}${dateHint}`, 'success', {
        label: 'Desfazer',
        onClick: async () => {
          await repo.deleteQuickExpense(household.id, createdId);
          showToast(`"${finalName}" anulado.`, 'info');
        },
      });
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível registar o gasto.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={template ? template.name : 'Registar Compra Avulsa'}
      subtitle={
        template
          ? 'Indica o valor e o dia desta compra'
          : 'Medicamentos, farmácia, compras pontuais — hoje, ontem ou qualquer dia'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {template ? (
          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#F5F5F7]">
            <BrandAvatar
              billName={template.name}
              categoryIcon={template.icon}
              categoryColor={template.color}
              size="md"
            />
            <div>
              <p className="text-[15px] font-semibold text-[#1D1D1F]">{template.name}</p>
              <p className="text-[12px] text-[#6E6E73]">
                {template.monthlyLimit
                  ? `Limite mensal: ${formatEuro(template.monthlyLimit)}`
                  : 'Sem limite mensal definido'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Sugestões rápidas de 1 toque (incl. Farmácia / Medicamentos!) */}
            <div className="flex flex-wrap gap-1.5">
              {AVULSO_QUICK_TYPES.map((preset) => {
                const selected = customName === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => applyAvulsoPreset(preset)}
                    className={`px-2.5 py-1.5 rounded-xl text-[12px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
                      selected
                        ? 'bg-[#0071E3]/12 border-[#0071E3] text-[#0071E3]'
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
                );
              })}
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[#6E6E73]">
                O que compraste?
              </label>
              <div className="flex items-center gap-2">
                <BrandAvatar
                  billName={customName}
                  categoryIcon={customIcon}
                  categoryColor={customColor}
                  size="md"
                />
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={80}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Ex: Uber, Continente, Medicamentos, Farmácia..."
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
          </div>
        )}

        {/* Valor com atalhos rápidos */}
        <div className="space-y-2">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">Valor (€)</label>
          <input
            type="text"
            inputMode="decimal"
            required
            autoFocus={Boolean(template)}
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder="0,00"
            className="w-full px-4 py-3.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[26px] font-semibold tracking-tight text-center tabular-nums"
          />

          <div className="flex flex-wrap gap-1.5 justify-center pt-0.5">
            {chips.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setAmountInput(String(val).replace('.', ','))}
                className="px-3 py-1.5 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[12.5px] font-medium tabular-nums transition-colors cursor-pointer"
              >
                {formatEuro(val)}
              </button>
            ))}
          </div>
        </div>

        {/* Data da compra: Hoje · Ontem · Escolher dia */}
        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">Quando foi?</label>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setDateStr(todayStr)}
              className={`h-9 px-3 rounded-xl text-[12.5px] font-medium transition-all cursor-pointer border ${
                dateStr === todayStr
                  ? 'bg-[#0071E3] border-[#0071E3] text-white'
                  : 'bg-[#F5F5F7] hover:bg-[#ECECF0] border-transparent text-[#1D1D1F]'
              }`}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setDateStr(yesterdayStr)}
              className={`h-9 px-3 rounded-xl text-[12.5px] font-medium transition-all cursor-pointer border ${
                dateStr === yesterdayStr
                  ? 'bg-[#0071E3] border-[#0071E3] text-white'
                  : 'bg-[#F5F5F7] hover:bg-[#ECECF0] border-transparent text-[#1D1D1F]'
              }`}
            >
              Ontem
            </button>
            <div className="relative flex-1 min-w-[140px]">
              <Calendar className="w-3.5 h-3.5 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[13px] font-medium text-[#1D1D1F]"
              />
            </div>
          </div>
        </div>

        {/* Cartão utilizado (deduz automaticamente do saldo!) */}
        <CardSelector
          value={accountId}
          onChange={setAccountId}
          label="Cartão utilizado (deduz do saldo)"
          noneLabel="Não deduzir de cartão"
        />

        {/* Categoria (no modo avulso) */}
        {!template && categories.length > 0 && (
          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-[#6E6E73]">
              Categoria (opcional — para o gráfico Onde Gasto)
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14px] text-[#1D1D1F]"
            >
              <option value="">Mostrar isolado pelo nome</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Dica útil IRS para Farmácia / Saúde */}
        {isHealthPurchase && (
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 px-3.5 py-2.5 flex items-start gap-2 text-[12px] text-emerald-800">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>
              Dica: em compras de <strong>Farmácia / Saúde</strong>, pedir fatura com NIF dá até{' '}
              <strong>15% de dedução no IRS</strong>.
            </span>
          </div>
        )}

        {/* Nota opcional */}
        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[#6E6E73]">
            Nota (opcional)
          </label>
          <input
            type="text"
            maxLength={200}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Wells, Farmácia Central, Ben-u-ron..."
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14px]"
          />
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 h-11 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[14px] font-medium shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'A registar...' : 'Registar Gasto'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
