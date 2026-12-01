import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { detectBrandFromName } from '../../lib/brandLogos';
import { FREQUENCY_LABELS } from '../../lib/billing';
import { downloadBillCalendarReminder } from '../../lib/calendarIcs';
import { AVAILABLE_CATEGORY_COLORS } from '../../lib/defaults';
import { formatMonthLabel } from '../../lib/format';
import { IRS_CATEGORIES } from '../../lib/irs';
import type { Bill, BillFrequency, Category, IrsCategory, SpaceScope } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';
import { CategoryIcon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { MonthPicker } from '../ui/MonthPicker';
import { CardSelector } from '../wallet/CardSelector';

interface BillFormModalProps {
  open: boolean;
  onClose: () => void;
  billToEdit: Bill | null;
  scope: SpaceScope;
  onOpenHistory?: (bill: Bill, scope: SpaceScope) => void;
}

type EntryMode = 'paid_now' | 'to_pay';

const FREQUENCIES_TO_PAY: BillFrequency[] = [
  'monthly',
  'once',
  'bimonthly',
  'quarterly',
  'annual',
];

const QUICK_SUGGESTED_CATEGORIES: Array<{
  name: string;
  icon: string;
  color: string;
  matchTokens: string[];
  autoIrs?: IrsCategory;
}> = [
  {
    name: 'Saúde & Farmácia',
    icon: 'Pill',
    color: '#06B6D4',
    matchTokens: ['saude', 'farmac', 'medicament'],
    autoIrs: 'health',
  },
  {
    name: 'Alimentação',
    icon: 'ShoppingCart',
    color: '#3B82F6',
    matchTokens: ['aliment', 'supermercado', 'comida'],
  },
  {
    name: 'Educação',
    icon: 'GraduationCap',
    color: '#6366F1',
    matchTokens: ['educac', 'faculdade', 'propinas', 'escola'],
    autoIrs: 'education',
  },
  {
    name: 'Lazer & Compras',
    icon: 'Sparkles',
    color: '#F97316',
    matchTokens: ['lazer', 'compras', 'roupa'],
  },
];

function normStr(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function getYesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toLocalDateStr(d);
}

export function BillFormModal({
  open,
  onClose,
  billToEdit,
  scope,
  onOpenHistory,
}: BillFormModalProps) {
  const { household, user, categories, selectedMonth, setSelectedMonth, repo, showToast } =
    useApp();

  // Modo da nova despesa: 'paid_now' (Já Pago na hora) vs 'to_pay' (A Pagar / Recorrente)
  const [entryMode, setEntryMode] = useState<EntryMode>('to_pay');
  const [purchaseDate, setPurchaseDate] = useState(() => toLocalDateStr(new Date()));

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [isVariable, setIsVariable] = useState(false);
  const [isDirectDebit, setIsDirectDebit] = useState(false);
  const [paymentReference, setPaymentReference] = useState('');
  const [irsCategory, setIrsCategory] = useState<IrsCategory>('none');
  const [dueDay, setDueDay] = useState('10');
  const [frequency, setFrequency] = useState<BillFrequency>('monthly');
  const [startMonth, setStartMonth] = useState(selectedMonth);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Criação rápida de categoria inline
  const [creatingCatName, setCreatingCatName] = useState<string | null>(null);
  const [addingCustomCat, setAddingCustomCat] = useState(false);
  const [customCatInput, setCustomCatInput] = useState('');

  const todayStr = toLocalDateStr(new Date());
  const yesterdayStr = getYesterdayStr();
  const isEditing = Boolean(billToEdit);
  const editBillId = billToEdit?.id ?? null;

  useEffect(() => {
    if (!open) return;
    setAddingCustomCat(false);
    setCustomCatInput('');
    setCreatingCatName(null);

    if (billToEdit) {
      setEntryMode('to_pay');
      setName(billToEdit.name);
      setCategoryId(billToEdit.categoryId || categories[0]?.id || '');
      setAmount(String(billToEdit.amount));
      setIsVariable(billToEdit.isVariable);
      setIsDirectDebit(Boolean(billToEdit.isDirectDebit));
      setPaymentReference(billToEdit.paymentReference ?? '');
      setIrsCategory(billToEdit.irsCategory ?? 'none');
      setDueDay(String(billToEdit.dueDay));
      setFrequency(billToEdit.frequency);
      setStartMonth(billToEdit.startMonth);
      setAccountId(billToEdit.accountId ?? null);
      setNotes(billToEdit.notes ?? '');
    } else {
      setEntryMode('to_pay');
      const nowMk = todayStr.slice(0, 7);
      setPurchaseDate(selectedMonth === nowMk ? todayStr : `${selectedMonth}-01`);
      setName('');
      setCategoryId(categories[0]?.id ?? '');
      setAmount('');
      setIsVariable(false);
      setIsDirectDebit(false);
      setPaymentReference('');
      setIrsCategory('none');
      setDueDay(String(Math.min(28, new Date().getDate())));
      setFrequency('monthly');
      setStartMonth(selectedMonth);
      setAccountId(null);
      setNotes('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editBillId]);

  if (!household || !user) return null;

  const isPaidNowMode = !isEditing && entryMode === 'paid_now';
  const effectiveFrequency: BillFrequency = isPaidNowMode ? 'once' : frequency;
  const isRecurring = effectiveFrequency !== 'once';

  const handleSwitchMode = (mode: EntryMode) => {
    setEntryMode(mode);
    if (mode === 'paid_now') {
      setFrequency('once');
      setIsVariable(false);
      setIsDirectDebit(false);
    } else if (frequency === 'once') {
      setFrequency('monthly');
    }
  };

  const handleSelectCategory = (cat: Category) => {
    setCategoryId(cat.id);
    if (!billToEdit && irsCategory === 'none') {
      const n = normStr(cat.name);
      if (n.includes('saude') || n.includes('farmac')) {
        setIrsCategory('health');
      } else if (n.includes('educac') || n.includes('propinas')) {
        setIrsCategory('education');
      }
    }
  };

  const handleQuickAddCategory = async (
    preset: (typeof QUICK_SUGGESTED_CATEGORIES)[number]
  ) => {
    if (creatingCatName) return;
    setCreatingCatName(preset.name);
    try {
      const newId = await repo.saveCategory(household.id, {
        name: preset.name,
        icon: preset.icon,
        color: preset.color,
        sortOrder: categories.length,
        isDefault: false,
      });
      setCategoryId(newId);
      if (preset.autoIrs && irsCategory === 'none') {
        setIrsCategory(preset.autoIrs);
      }
      showToast(`Categoria "${preset.name}" criada e selecionada!`);
    } catch (err) {
      console.error(err);
      showToast('Não foi possível criar a categoria.', 'error');
    } finally {
      setCreatingCatName(null);
    }
  };

  const handleCreateCustomCategory = async () => {
    const trimmed = customCatInput.trim();
    if (!trimmed || creatingCatName) return;
    setCreatingCatName(trimmed);
    try {
      const color = AVAILABLE_CATEGORY_COLORS[categories.length % AVAILABLE_CATEGORY_COLORS.length];
      const n = normStr(trimmed);
      const inferredIcon =
        n.includes('farmac') || n.includes('medicament')
          ? 'Pill'
          : n.includes('saude') || n.includes('medic')
          ? 'HeartPulse'
          : n.includes('super') || n.includes('aliment')
          ? 'ShoppingCart'
          : n.includes('ginasio') || n.includes('desport')
          ? 'Dumbbell'
          : 'Tag';
      const newId = await repo.saveCategory(household.id, {
        name: trimmed.slice(0, 50),
        icon: inferredIcon,
        color,
        sortOrder: categories.length,
        isDefault: false,
      });
      setCategoryId(newId);
      setCustomCatInput('');
      setAddingCustomCat(false);
      showToast(`Categoria "${trimmed}" criada!`);
    } catch (err) {
      console.error(err);
      showToast('Não foi possível criar a categoria.', 'error');
    } finally {
      setCreatingCatName(null);
    }
  };

  const missingSuggestions = QUICK_SUGGESTED_CATEGORIES.filter(
    (sug) =>
      !categories.some((c) => {
        const n = normStr(c.name);
        return sug.matchTokens.some((tok) => n.includes(tok));
      })
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedAmount = amount.trim().replace(',', '.');
    const parsedAmount = Number(normalizedAmount);
    if (!name.trim()) return;
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0 || parsedAmount > 1000000) {
      showToast('Introduz um valor válido em euros (ex: 18,50).', 'error');
      return;
    }

    const roundedAmount = Math.round(parsedAmount * 100) / 100;
    const finalCatId = categoryId || categories[0]?.id || 'outros';

    // Determinar mês, dia e data de pagamento consoante o modo (Já Pago vs A Pagar)
    let finalStartMonth = startMonth;
    let finalDueDay = Math.min(31, Math.max(1, Math.round(Number(dueDay) || 1)));
    let paidAtDate: Date | undefined;

    if (isPaidNowMode && /^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) {
      const [y, m, d] = purchaseDate.split('-').map(Number);
      finalStartMonth = purchaseDate.slice(0, 7);
      finalDueDay = d;
      paidAtDate = purchaseDate === todayStr ? new Date() : new Date(y, m - 1, d, 12, 0, 0);
    }

    const billPayload: Omit<Bill, 'id'> = {
      name: name.trim(),
      categoryId: finalCatId,
      amount: roundedAmount,
      isVariable: effectiveFrequency === 'once' ? false : isVariable,
      isDirectDebit: effectiveFrequency === 'once' ? false : isDirectDebit,
      paymentReference: isPaidNowMode ? '' : paymentReference.trim().slice(0, 120),
      irsCategory,
      dueDay: finalDueDay,
      frequency: effectiveFrequency,
      startMonth: finalStartMonth,
      endMonth: effectiveFrequency === 'once' ? finalStartMonth : billToEdit?.endMonth ?? null,
      isActive: billToEdit ? billToEdit.isActive : true,
      notes: notes.trim(),
      createdBy: billToEdit?.createdBy || user.uid,
      accountId,
    };

    setSaving(true);
    try {
      const savedId = await repo.saveBill(household.id, scope, billPayload, billToEdit?.id);

      // Se foi criada no modo "Já Pago", marca imediatamente como paga na data exata e deduz do cartão!
      if (isPaidNowMode) {
        await repo.markBillPaid(household.id, scope, {
          bill: { ...billPayload, id: savedId },
          monthKey: finalStartMonth,
          amountPaid: roundedAmount,
          user,
          existingPayment: null,
          notes: notes.trim(),
          paidAt: paidAtDate,
          accountId,
        });
      }

      const movedToOtherMonth = !isEditing && finalStartMonth !== selectedMonth;
      if (movedToOtherMonth) {
        showToast(
          `"${billPayload.name}" guardada em ${formatMonthLabel(finalStartMonth)}!`,
          'success',
          {
            label: `Ver ${formatMonthLabel(finalStartMonth).split(' ')[0]}`,
            onClick: () => setSelectedMonth(finalStartMonth),
          }
        );
      } else {
        showToast(
          billToEdit
            ? 'Despesa atualizada.'
            : isPaidNowMode
            ? `"${billPayload.name}" registada como paga!`
            : `"${billPayload.name}" adicionada às contas a pagar!`
        );
      }

      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível guardar a despesa.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!billToEdit) return;
    if (
      !window.confirm(
        `Eliminar permanentemente "${billToEdit.name}" e todos os pagamentos e comprovativos associados?`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      await repo.deleteBill(household.id, scope, billToEdit.id);
      showToast('Registo eliminado.', 'info');
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Erro ao eliminar registo.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const detectedBrand = detectBrandFromName(name);
  const selectedCategoryObj = categories.find((c) => c.id === categoryId) ?? null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={billToEdit ? 'Editar Despesa' : 'Nova Despesa'}
      subtitle={
        isPaidNowMode
          ? 'Compra já efetuada — entra logo como paga na data escolhida'
          : isRecurring && effectiveFrequency !== 'monthly'
          ? 'Conta a pagar · Entra automaticamente no Fundo de Manobra'
          : 'Conta recorrente ou futura por pagar'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Seletor principal (ao criar): Já Pago vs A Pagar */}
        {!isEditing && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSwitchMode('paid_now')}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                isPaidNowMode
                  ? 'border-emerald-500 bg-emerald-50/80 ring-1 ring-emerald-500/40'
                  : 'border-black/[0.06] bg-[#F5F5F7] hover:bg-[#ECECF0]'
              }`}
            >
              <CheckCircle2
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  isPaidNowMode ? 'text-emerald-600' : 'text-[#86868B]'
                }`}
              />
              <div>
                <p className="text-[13.5px] font-semibold text-[#1D1D1F] leading-tight">
                  Já Pago
                </p>
                <p className="text-[11px] text-[#6E6E73] mt-0.5 leading-snug">
                  Compra única já paga (ex: Farmácia)
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMode('to_pay')}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                !isPaidNowMode
                  ? 'border-[#0071E3] bg-[#0071E3]/[0.08] ring-1 ring-[#0071E3]/40'
                  : 'border-black/[0.06] bg-[#F5F5F7] hover:bg-[#ECECF0]'
              }`}
            >
              <Clock
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  !isPaidNowMode ? 'text-[#0071E3]' : 'text-[#86868B]'
                }`}
              />
              <div>
                <p className="text-[13.5px] font-semibold text-[#1D1D1F] leading-tight">
                  A Pagar
                </p>
                <p className="text-[11px] text-[#6E6E73] mt-0.5 leading-snug">
                  Conta c/ vencimento (ex: Netflix, IUC)
                </p>
              </div>
            </button>
          </div>
        )}

        {/* Nome + deteção automática de logo da marca */}
        <div>
          <div className="flex items-center justify-between mb-1.5 px-1">
            <label className="text-[12px] font-medium text-[#6E6E73]">
              {isPaidNowMode ? 'O que compraste?' : 'Nome da conta'}
            </label>
            {detectedBrand && (
              <span className="text-[11.5px] font-medium text-emerald-700 animate-fade-in">
                Logo reconhecido: {detectedBrand.label}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <BrandAvatar
              billName={name}
              categoryIcon={selectedCategoryObj?.icon}
              categoryColor={selectedCategoryObj?.color}
              size="md"
            />
            <input
              type="text"
              required
              maxLength={100}
              autoFocus={!billToEdit}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                isPaidNowMode
                  ? 'Ex: Medicamentos, Farmácia, Consulta, Ténis...'
                  : 'Ex: Netflix, Spotify, MEO, Seguro Auto, IUC...'
              }
              className="flex-1 px-4 py-3 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[15px]"
            />
          </div>
        </div>

        {/* Categoria (pills visuais + sugestões 1 toque + criar inline) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <label className="text-[12px] font-medium text-[#6E6E73]">Categoria</label>
            {!addingCustomCat && (
              <button
                type="button"
                onClick={() => setAddingCustomCat(true)}
                className="text-[11.5px] font-medium text-[#0071E3] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Nova categoria</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {categories.map((cat) => {
              const selected = categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl border text-left text-[13px] font-medium transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#1D1D1F] text-white border-[#1D1D1F] shadow-xs'
                      : 'bg-[#F5F5F7] text-[#1D1D1F] border-transparent hover:bg-[#ECECF0]'
                  }`}
                >
                  <CategoryIcon
                    name={cat.icon}
                    className="w-4 h-4 shrink-0"
                    style={{ color: cat.color }}
                  />
                  <span className="truncate">{cat.name}</span>
                </button>
              );
            })}
          </div>

          {missingSuggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {missingSuggestions.map((sug) => (
                <button
                  key={sug.name}
                  type="button"
                  disabled={Boolean(creatingCatName)}
                  onClick={() => handleQuickAddCategory(sug)}
                  className="px-2.5 py-1.5 rounded-xl border border-dashed border-black/15 hover:border-[#0071E3] bg-[#F5F5F7]/70 hover:bg-[#0071E3]/[0.06] text-[12px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CategoryIcon
                    name={sug.icon}
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: sug.color }}
                  />
                  <span>
                    {creatingCatName === sug.name ? 'A criar...' : `+ ${sug.name}`}
                  </span>
                </button>
              ))}
            </div>
          )}

          {addingCustomCat && (
            <div className="flex items-center gap-1.5 pt-0.5 animate-fade-in">
              <input
                type="text"
                autoFocus
                maxLength={50}
                value={customCatInput}
                onChange={(e) => setCustomCatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCreateCustomCategory();
                  } else if (e.key === 'Escape') {
                    setAddingCustomCat(false);
                  }
                }}
                placeholder="Nome da nova categoria (ex: Farmácia, Ginásio...)"
                className="flex-1 px-3 py-2 rounded-xl bg-[#F5F5F7] border border-[#0071E3] focus:bg-white focus:outline-none text-[13.5px]"
              />
              <button
                type="button"
                disabled={!customCatInput.trim() || Boolean(creatingCatName)}
                onClick={() => void handleCreateCustomCategory()}
                className="h-9 px-3 rounded-xl bg-[#0071E3] text-white text-[12.5px] font-medium inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Criar</span>
              </button>
              <button
                type="button"
                onClick={() => setAddingCustomCat(false)}
                aria-label="Cancelar"
                className="h-9 w-9 rounded-xl bg-[#F5F5F7] text-[#6E6E73] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* MODO "JÁ PAGO": Valor pago + Quando foi (Hoje / Ontem / Calendário) */}
        {isPaidNowMode ? (
          <div className="space-y-4">
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                Valor pago (€)
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                placeholder="0,00"
                className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[20px] font-semibold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                Data da compra
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setPurchaseDate(todayStr)}
                  className={`h-10 px-3.5 rounded-xl text-[13px] font-medium transition-all cursor-pointer border ${
                    purchaseDate === todayStr
                      ? 'bg-[#0071E3] border-[#0071E3] text-white'
                      : 'bg-[#F5F5F7] hover:bg-[#ECECF0] border-transparent text-[#1D1D1F]'
                  }`}
                >
                  Hoje
                </button>
                <button
                  type="button"
                  onClick={() => setPurchaseDate(yesterdayStr)}
                  className={`h-10 px-3.5 rounded-xl text-[13px] font-medium transition-all cursor-pointer border ${
                    purchaseDate === yesterdayStr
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
                    required
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full h-10 pl-8 pr-3 rounded-xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[13.5px] font-medium text-[#1D1D1F]"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* MODO "A PAGAR" (ou Edição): Valor + Dia + Recorrência + Opções de Conta */
          <>
            {/* Recorrência primeiro para adaptar os campos logo abaixo */}
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                Recorrência
              </label>
              <div className="flex flex-wrap gap-2">
                {FREQUENCIES_TO_PAY.map((freq) => {
                  const active = frequency === freq;
                  return (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => {
                        setFrequency(freq);
                        if (freq === 'once') {
                          setIsVariable(false);
                          setIsDirectDebit(false);
                        }
                      }}
                      className={`px-3.5 py-2 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0071E3] text-white shadow-xs'
                          : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#ECECF0]'
                      }`}
                    >
                      {FREQUENCY_LABELS[freq]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Valor + Dia */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                  {frequency === 'once'
                    ? 'Valor (€)'
                    : isVariable
                    ? 'Valor estimado (€)'
                    : 'Valor fixo (€)'}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                  placeholder="0,00"
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[15px] tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                  {frequency === 'once' ? 'Dia da despesa' : 'Dia de vencimento'}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[15px] tabular-nums"
                />
              </div>
            </div>

            {/* Mês inicial / de referência */}
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                {frequency === 'once' ? 'Mês da despesa' : 'Mês de início / referência'}
              </label>
              <MonthPicker value={startMonth} onChange={setStartMonth} />
              {frequency !== 'monthly' && frequency !== 'once' && (
                <p className="text-[11.5px] text-[#6E6E73] mt-1 ml-1">
                  Define o ciclo de cobrança (ex: Anual em Março aparece todos os anos em Março).
                </p>
              )}
            </div>

            {/* Opções que só fazem sentido em contas recorrentes (não em compras únicas!) */}
            {isRecurring && (
              <div className="space-y-2.5">
                <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#F5F5F7] cursor-pointer">
                  <div>
                    <p className="text-[14px] font-medium text-[#1D1D1F]">
                      Valor variável / estimado
                    </p>
                    <p className="text-[12px] text-[#6E6E73]">
                      Permite confirmar o valor exato da fatura ao marcar como paga
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={isVariable}
                    onChange={(e) => setIsVariable(e.target.checked)}
                    className="w-5 h-5 accent-[#0071E3] rounded cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#F5F5F7] cursor-pointer">
                  <div>
                    <p className="text-[14px] font-medium text-[#1D1D1F]">Débito Direto</p>
                    <p className="text-[12px] text-[#6E6E73]">
                      Cobrado automaticamente no banco (não precisa de MB WAY / Multibanco)
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={isDirectDebit}
                    onChange={(e) => setIsDirectDebit(e.target.checked)}
                    className="w-5 h-5 accent-[#0071E3] rounded cursor-pointer shrink-0"
                  />
                </label>
              </div>
            )}

            {/* IBAN / Entidade & Referência (para contas por pagar) */}
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                IBAN ou Entidade / Referência (opcional — copiável em 1 toque)
              </label>
              <input
                type="text"
                maxLength={120}
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="Ex: PT50 0033... ou Ent. 21098 · Ref. 123 456 789"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[14px] font-mono"
              />
            </div>
          </>
        )}

        {/* Cartão utilizado (deduz automaticamente do saldo!) */}
        <CardSelector
          value={accountId}
          onChange={setAccountId}
          label={
            isPaidNowMode
              ? 'Cartão com que pagaste (deduz logo do saldo)'
              : 'Cartão associado (deduz ao marcar como paga)'
          }
          noneLabel="Não deduzir de cartão"
        />

        {/* Dedução IRS (e-Fatura) opcional — útil tanto em Já Pago (Farmácia!) como em A Pagar */}
        <div>
          <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
            Dedução IRS / e-Fatura (opcional)
          </label>
          <select
            value={irsCategory}
            onChange={(e) => setIrsCategory(e.target.value as IrsCategory)}
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[14px] text-[#1D1D1F] cursor-pointer"
          >
            <option value="none">Não contar para deduções de IRS</option>
            {IRS_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label} ({c.rateLabel} · teto {c.capEur} €)
              </option>
            ))}
          </select>
        </div>

        {/* Notas */}
        <div>
          <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
            Notas (opcional)
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              isPaidNowMode
                ? 'Ex: Farmácia Central, receita médica, fatura com NIF...'
                : 'Ex: Referência, contrato, detalhes...'
            }
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[14px] resize-none"
          />
        </div>

        {/* Ações extras ao editar */}
        {billToEdit && (
          <div className="flex flex-wrap gap-2 pt-1">
            {billToEdit.frequency !== 'once' && (
              <button
                type="button"
                onClick={() => {
                  downloadBillCalendarReminder(billToEdit, selectedMonth);
                  showToast('Lembrete de calendário (.ics) descarregado!');
                }}
                className="flex-1 py-2.5 px-3 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4 text-[#0071E3]" />
                <span>Lembrete no Calendário</span>
              </button>
            )}

            {onOpenHistory && billToEdit.frequency !== 'once' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenHistory(billToEdit, scope);
                }}
                className="py-2.5 px-3.5 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <TrendingUp className="w-4 h-4 text-[#0071E3]" />
                <span>Evolução</span>
              </button>
            )}
          </div>
        )}

        {/* Botões */}
        <div className="flex items-center gap-2.5 pt-2">
          {billToEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={handleDelete}
              aria-label="Eliminar despesa"
              className="h-12 px-4 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline text-[14px]">Apagar</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-12 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] font-medium text-[14.5px] transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving || !name.trim() || !amount}
            className={`flex-[1.4] h-12 rounded-2xl disabled:opacity-50 text-white font-medium text-[14.5px] transition-colors cursor-pointer ${
              isPaidNowMode
                ? 'bg-[#28A745] hover:bg-[#23963D]'
                : 'bg-[#0071E3] hover:bg-[#0077ED]'
            }`}
          >
            {saving
              ? 'A guardar...'
              : billToEdit
              ? 'Guardar alterações'
              : isPaidNowMode
              ? 'Registar como Pago'
              : 'Adicionar a Pagar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
