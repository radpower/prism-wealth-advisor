import React, { useMemo, useState } from 'react';
import {
  Check,
  FileText,
  HeartPulse,
  Pill,
  Plus,
  Receipt,
  Stethoscope,
  Syringe,
  TestTube2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { formatDateShortPt, todayDateKey } from '../../lib/dates';
import { formatEuro, parseCurrencyInput } from '../../lib/format';
import type { HealthEntry, HealthEntryType } from '../../types';
import { Modal } from '../ui/Modal';

const ENTRY_META: Record<
  HealthEntryType,
  { label: string; short: string; color: string; Icon: typeof Pill }
> = {
  medication: { label: 'Medicação', short: 'Medicação', color: '#EC4899', Icon: Pill },
  consult: { label: 'Consulta', short: 'Consulta', color: '#10B981', Icon: Stethoscope },
  exam: { label: 'Análises / Exame', short: 'Exame', color: '#14B8A6', Icon: TestTube2 },
  vaccine: { label: 'Vacina', short: 'Vacina', color: '#6366F1', Icon: Syringe },
  prescription: { label: 'Receita / Relatório', short: 'Receita', color: '#0071E3', Icon: FileText },
};

export function HealthSection() {
  const { household, categories, selectedMonth, repo, showToast } = useApp();
  const { healthEntries } = useHub();

  const today = todayDateKey();
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<HealthEntry | null>(null);

  const [entryType, setEntryType] = useState<HealthEntryType>('medication');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [dosage, setDosage] = useState('');
  const [schedule, setSchedule] = useState('');
  const [doctorOrPlace, setDoctorOrPlace] = useState('');
  const [costInput, setCostInput] = useState('');
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const activeMeds = useMemo(
    () => healthEntries.filter((e) => e.entryType === 'medication' && e.active),
    [healthEntries]
  );

  const records = useMemo(
    () => healthEntries.filter((e) => !(e.entryType === 'medication' && e.active)),
    [healthEntries]
  );

  const openModal = (type: HealthEntryType = 'medication', existing: HealthEntry | null = null) => {
    setEditTarget(existing);
    if (existing) {
      setEntryType(existing.entryType);
      setTitle(existing.title);
      setDate(existing.date ?? today);
      setDosage(existing.dosage);
      setSchedule(existing.schedule);
      setDoctorOrPlace(existing.doctorOrPlace);
      setCostInput(existing.cost !== null ? String(existing.cost) : '');
      setNotes(existing.notes);
      setActive(existing.active);
    } else {
      setEntryType(type);
      setTitle('');
      setDate(today);
      setDosage('');
      setSchedule('');
      setDoctorOrPlace('');
      setCostInput('');
      setNotes('');
      setActive(true);
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!household || !title.trim()) return;

    const parsedCost = costInput.trim() ? parseCurrencyInput(costInput) : null;
    setSaving(true);
    try {
      await repo.saveHealthEntry(
        household.id,
        {
          entryType,
          title: title.trim(),
          date: entryType === 'medication' ? date || null : date || today,
          dosage: dosage.trim(),
          schedule: schedule.trim(),
          doctorOrPlace: doctorOrPlace.trim(),
          active,
          takenDates: editTarget?.takenDates ?? [],
          cost: parsedCost !== null && parsedCost >= 0 ? parsedCost : null,
          notes: notes.trim(),
        },
        editTarget?.id
      );
      showToast(editTarget ? 'Registo de saúde atualizado!' : 'Adicionado ao Dossier de Saúde!');
      setModalOpen(false);
    } catch (err) {
      console.error(err);
      showToast('Não foi possível guardar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTakenToday = async (med: HealthEntry) => {
    if (!household) return;
    const takenToday = med.takenDates.includes(today);
    const nextTaken = takenToday
      ? med.takenDates.filter((d) => d !== today)
      : [...med.takenDates, today];
    try {
      await repo.saveHealthEntry(
        household.id,
        {
          entryType: med.entryType,
          title: med.title,
          date: med.date,
          dosage: med.dosage,
          schedule: med.schedule,
          doctorOrPlace: med.doctorOrPlace,
          active: med.active,
          takenDates: nextTaken,
          cost: med.cost,
          notes: med.notes,
        },
        med.id
      );
      if (!takenToday) {
        showToast(`${med.title} marcado como tomado hoje!`);
      }
    } catch {
      showToast('Erro ao atualizar toma.', 'error');
    }
  };

  const handleLogToFinances = async (entry: HealthEntry) => {
    if (!household || !entry.cost || entry.cost <= 0) return;
    const healthCat = categories.find((c) =>
      c.name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .includes('saude')
    );
    try {
      const createdId = await repo.addQuickExpense(household.id, {
        templateId: null,
        name: entry.title,
        icon: 'Pill',
        color: '#10B981',
        categoryId: healthCat?.id ?? '',
        amount: entry.cost,
        monthKey: entry.date ? entry.date.slice(0, 7) : selectedMonth,
        notes: entry.doctorOrPlace || 'Dossier de Saúde',
        accountId: null,
      });
      showToast(`${entry.title} (${formatEuro(entry.cost)}) registado nas Finanças!`, 'success', {
        label: 'Desfazer',
        onClick: async () => {
          await repo.deleteQuickExpense(household.id, createdId);
          showToast('Despesa anulada.', 'info');
        },
      });
    } catch {
      showToast('Não foi possível registar nas Finanças.', 'error');
    }
  };

  const handleDelete = async (entry: HealthEntry) => {
    if (!household) return;
    try {
      await repo.deleteHealthEntry(household.id, entry.id);
      showToast('Registo removido.', 'info');
    } catch {
      showToast('Erro ao remover registo.', 'error');
    }
  };

  return (
    <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl tint-emerald flex items-center justify-center">
            <HeartPulse className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-display text-[17px] font-bold text-[#1D1D1F] leading-tight">
              Dossier de Saúde & Medicação
            </h3>
            <p className="text-[12px] text-[#86868B]">
              Medicação diária, consultas, análises, vacinas e receitas ligadas às tuas Finanças.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openModal('medication')}
            className="h-9 px-3 rounded-xl tint-pink text-[12.5px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
          >
            <Pill className="w-3.5 h-3.5" />
            <span>Medicação</span>
          </button>
          <button
            type="button"
            onClick={() => openModal('consult')}
            className="h-9 px-3.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-[#0071E3]/25 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.4} />
            <span>Novo Registo</span>
          </button>
        </div>
      </div>

      {/* Medicação Atual */}
      <div className="space-y-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
          Medicação Ativa
        </p>

        {activeMeds.length === 0 ? (
          <div className="surface-panel rounded-2xl p-3.5 text-[13px] text-[#6E6E73]">
            Nenhuma medicação ativa registada. Adiciona aqui os teus medicamentos para controlar a dose e a toma diária.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activeMeds.map((med) => {
              const takenToday = med.takenDates.includes(today);
              return (
                <div
                  key={med.id}
                  className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 ${
                    takenToday ? 'tint-emerald' : 'surface-tile'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openModal('medication', med)}
                    className="min-w-0 text-left flex-1 cursor-pointer"
                  >
                    <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">{med.title}</p>
                    <p className="text-[12px] text-[#6E6E73] truncate">
                      {[med.dosage, med.schedule].filter(Boolean).join(' · ') || 'Medicação ativa'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleTakenToday(med)}
                    className={`h-8 px-3 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
                      takenToday
                        ? 'bg-emerald-600 text-white'
                        : 'surface-elevated text-[#1D1D1F] hover:border-emerald-500'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                    <span>{takenToday ? 'Tomado' : 'Tomei hoje'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Histórico Médico */}
      <div className="space-y-2.5 pt-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
          Consultas, Exames, Vacinas & Receitas
        </p>

        {records.length === 0 ? (
          <div className="surface-panel rounded-2xl p-4 text-center text-[13px] text-[#86868B]">
            Sem registos clínicos ainda. Guarda aqui resultados de análises, consultas ou receitas médicas.
          </div>
        ) : (
          <div className="space-y-2">
            {records.map((entry) => {
              const meta = ENTRY_META[entry.entryType];
              const Icon = meta.Icon;
              return (
                <div
                  key={entry.id}
                  className="surface-tile p-3 rounded-2xl flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => openModal(entry.entryType, entry)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: meta.color }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                        {entry.title}
                      </p>
                      <p className="text-[12px] text-[#6E6E73] truncate">
                        {meta.short}
                        {entry.date ? ` · ${formatDateShortPt(entry.date)}` : ''}
                        {entry.doctorOrPlace ? ` · ${entry.doctorOrPlace}` : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {entry.cost !== null && entry.cost > 0 && (
                      <button
                        type="button"
                        onClick={() => handleLogToFinances(entry)}
                        title="Registar este valor nos Gastos Rápidos de Saúde"
                        className="h-8 px-2.5 rounded-xl tint-emerald text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer tabular-nums money-sensitive hover:opacity-90"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>{formatEuro(entry.cost)}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(entry)}
                      title="Apagar"
                      className="w-7 h-7 rounded-lg hover:bg-red-500/15 text-[#86868B] hover:text-red-500 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Registo de Saúde */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editTarget ? 'Editar Registo de Saúde' : 'Novo Registo de Saúde'}
        subtitle="Guarda medicação, consultas, exames, vacinas ou receitas"
        maxWidthClass="sm:max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {(Object.keys(ENTRY_META) as HealthEntryType[]).map((t) => {
              const m = ENTRY_META[t];
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setEntryType(t)}
                  className={`px-2.5 py-2 rounded-xl text-[12px] font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                    entryType === t
                      ? 'tint-blue'
                      : 'surface-tile text-[#6E6E73]'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                  <span className="truncate">{m.short}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Nome / Descrição
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                entryType === 'medication'
                  ? 'Ex: Brufen 400mg / Vitamina D'
                  : 'Ex: Análises ao Sangue / Consulta Dentista'
              }
              className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14.5px]"
            />
          </div>

          {entryType === 'medication' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                  Dose
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="Ex: 1 comprimido"
                  className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                  Horário
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                  placeholder="Ex: Manhã e Noite"
                  className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14px]"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                Data
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                Custo (€, opcional)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={costInput}
                onChange={(e) => setCostInput(e.target.value.replace(/[^0-9.,]/g, ''))}
                placeholder="0,00"
                className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14px] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Médico / Clínica / Farmácia (opcional)
            </label>
            <input
              type="text"
              maxLength={100}
              value={doctorOrPlace}
              onChange={(e) => setDoctorOrPlace(e.target.value)}
              placeholder="Ex: CUF / Centro de Saúde / Farmácia"
              className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14px]"
            />
          </div>

          {entryType === 'medication' && (
            <label className="surface-panel flex items-center justify-between px-3.5 py-2.5 rounded-2xl cursor-pointer">
              <span className="text-[13px] font-medium text-[#1D1D1F]">
                Medicação ativa (mostrar toma diária)
              </span>
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 accent-[#0071E3] cursor-pointer"
              />
            </label>
          )}

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Notas / Resultados (opcional)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Tomar após as refeições, código da receita..."
              className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[13.5px] resize-none"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 h-11 rounded-2xl surface-tile text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[14px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'A guardar...' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
