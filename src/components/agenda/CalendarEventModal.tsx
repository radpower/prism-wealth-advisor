import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  FileCheck2,
  GraduationCap,
  MapPin,
  Stethoscope,
  TestTube2,
  Trash2,
  User,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { todayDateKey } from '../../lib/dates';
import type { CalendarEvent, CalendarEventKind, StudyStatus } from '../../types';
import { Modal } from '../ui/Modal';

export const EVENT_KIND_META: Record<
  CalendarEventKind,
  { label: string; short: string; color: string; group: 'uni' | 'health' | 'personal' }
> = {
  uni_freq: {
    label: 'Frequência (Uni)',
    short: 'Frequência',
    color: '#6366F1',
    group: 'uni',
  },
  uni_exam: {
    label: 'Exame (Uni)',
    short: 'Exame Uni',
    color: '#8B5CF6',
    group: 'uni',
  },
  uni_delivery: {
    label: 'Entrega / Trabalho',
    short: 'Entrega',
    color: '#EC4899',
    group: 'uni',
  },
  health_consult: {
    label: 'Consulta Médica',
    short: 'Consulta',
    color: '#10B981',
    group: 'health',
  },
  health_exam: {
    label: 'Exame / Análises',
    short: 'Exame Médico',
    color: '#14B8A6',
    group: 'health',
  },
  personal: {
    label: 'Compromisso Pessoal',
    short: 'Pessoal',
    color: '#0071E3',
    group: 'personal',
  },
  other: {
    label: 'Outro Evento',
    short: 'Outro',
    color: '#64748B',
    group: 'personal',
  },
};

export const STUDY_STATUS_META: Record<
  StudyStatus,
  { label: string; bg: string; text: string }
> = {
  todo: { label: 'Por estudar', bg: 'bg-amber-50', text: 'text-amber-700' },
  reviewing: { label: 'A rever', bg: 'bg-indigo-50', text: 'text-indigo-700' },
  done: { label: 'Pronto', bg: 'bg-emerald-50', text: 'text-emerald-700' },
};

export function EventKindIcon({
  kind,
  className = 'w-4 h-4',
}: {
  kind: CalendarEventKind;
  className?: string;
}) {
  switch (kind) {
    case 'uni_freq':
      return <BookOpen className={className} />;
    case 'uni_exam':
      return <GraduationCap className={className} />;
    case 'uni_delivery':
      return <FileCheck2 className={className} />;
    case 'health_consult':
      return <Stethoscope className={className} />;
    case 'health_exam':
      return <TestTube2 className={className} />;
    case 'personal':
      return <User className={className} />;
    default:
      return <CalendarDays className={className} />;
  }
}

interface CalendarEventModalProps {
  open: boolean;
  eventToEdit: CalendarEvent | null;
  defaultDate?: string;
  defaultKind?: CalendarEventKind;
  onClose: () => void;
}

export function CalendarEventModal({
  open,
  eventToEdit,
  defaultDate,
  defaultKind = 'uni_freq',
  onClose,
}: CalendarEventModalProps) {
  const { household, repo, showToast } = useApp();

  const [kind, setKind] = useState<CalendarEventKind>(defaultKind);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayDateKey());
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [course, setCourse] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [studyStatus, setStudyStatus] = useState<StudyStatus>('todo');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (eventToEdit) {
      setKind(eventToEdit.kind);
      setTitle(eventToEdit.title);
      setDate(eventToEdit.date);
      setTime(eventToEdit.time);
      setLocation(eventToEdit.location);
      setCourse(eventToEdit.course);
      setWeightInput(eventToEdit.weightPct !== null ? String(eventToEdit.weightPct) : '');
      setStudyStatus(eventToEdit.studyStatus);
      setNotes(eventToEdit.notes);
    } else {
      setKind(defaultKind);
      setTitle('');
      setDate(defaultDate || todayDateKey());
      setTime('');
      setLocation('');
      setCourse('');
      setWeightInput('');
      setStudyStatus('todo');
      setNotes('');
    }
    setSaving(false);
  }, [open, eventToEdit, defaultDate, defaultKind]);

  if (!open || !household) return null;

  const isUni = EVENT_KIND_META[kind].group === 'uni';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Dá um título ao evento.', 'error');
      return;
    }

    const parsedWeight =
      isUni && weightInput.trim() !== ''
        ? Math.min(100, Math.max(0, Number(weightInput.replace(',', '.'))))
        : null;

    setSaving(true);
    try {
      await repo.saveCalendarEvent(
        household.id,
        {
          title: title.trim(),
          kind,
          date,
          time: time.trim(),
          location: location.trim(),
          course: isUni ? course.trim() : '',
          weightPct: Number.isFinite(parsedWeight as number) ? parsedWeight : null,
          studyStatus: isUni ? studyStatus : 'todo',
          color: EVENT_KIND_META[kind].color,
          notes: notes.trim(),
          completed: eventToEdit?.completed ?? false,
        },
        eventToEdit?.id
      );
      showToast(eventToEdit ? 'Evento atualizado!' : 'Evento adicionado à Agenda!');
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível guardar o evento.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!eventToEdit) return;
    setSaving(true);
    try {
      await repo.deleteCalendarEvent(household.id, eventToEdit.id);
      showToast('Evento removido da Agenda.', 'info');
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Erro ao remover evento.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={eventToEdit ? 'Editar Evento' : 'Novo Evento na Agenda'}
      subtitle="Consultas, exames médicos, frequências, exames da uni ou compromissos"
      maxWidthClass="sm:max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Tipo de evento */}
        <div>
          <label className="block text-[12px] font-medium text-[#6E6E73] mb-2 ml-1">
            Tipo de evento
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {(Object.keys(EVENT_KIND_META) as CalendarEventKind[]).map((k) => {
              const meta = EVENT_KIND_META[k];
              const active = kind === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`px-2.5 py-2 rounded-xl border text-[12px] font-medium flex items-center gap-2 transition-all cursor-pointer ${
                    active
                      ? 'border-[#0071E3] bg-[#0071E3]/10 text-[#1D1D1F]'
                      : 'border-black/[0.06] bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span className="truncate">{meta.short}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Título */}
        <div>
          <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
            Título
          </label>
          <input
            type="text"
            required
            autoFocus
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              isUni
                ? 'Ex: 1.ª Frequência de Cálculo II'
                : EVENT_KIND_META[kind].group === 'health'
                ? 'Ex: Consulta Dentista · Dr. Costa'
                : 'Ex: Renovar Cartão de Cidadão'
            }
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[14.5px] text-[#1D1D1F]"
          />
        </div>

        {/* Data e Hora */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Data
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[14px] text-[#1D1D1F]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Hora (opcional)
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[14px] text-[#1D1D1F]"
            />
          </div>
        </div>

        {/* Local / Sala */}
        <div>
          <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
            {isUni ? 'Sala / Edifício (opcional)' : 'Local / Clínica (opcional)'}
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              maxLength={100}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={isUni ? 'Ex: Anfiteatro B1' : 'Ex: Hospital CUF / Clínica'}
              className="w-full pl-9 pr-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[14px] text-[#1D1D1F]"
            />
          </div>
        </div>

        {/* Campos exclusivos Universidade */}
        {isUni && (
          <div className="surface-panel p-3.5 rounded-2xl space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[11.5px] font-medium text-[#6E6E73] mb-1 ml-0.5">
                  Cadeira
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  placeholder="Ex: Algoritmos e Estruturas de Dados"
                  className="w-full px-3 py-2 rounded-xl surface-input text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#6E6E73] mb-1 ml-0.5">
                  Peso (%)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value.replace(/[^0-9.,]/g, ''))}
                  placeholder="Ex: 40"
                  className="w-full px-3 py-2 rounded-xl surface-input text-[13.5px] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#6E6E73] mb-1.5 ml-0.5">
                Estado de preparação
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['todo', 'reviewing', 'done'] as StudyStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStudyStatus(st)}
                    className={`py-2 rounded-xl text-[12px] font-semibold transition-all cursor-pointer ${
                      studyStatus === st
                        ? 'bg-[#0071E3] text-white'
                        : 'surface-elevated text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {STUDY_STATUS_META[st].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Notas */}
        <div>
          <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
            Notas (matéria que sai, levar jejum, documentos...)
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Opcional..."
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[13.5px] text-[#1D1D1F] resize-none"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          {eventToEdit ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={saving}
              className="h-11 px-3.5 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Apagar</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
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
              className="h-11 px-5 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[14px] font-semibold shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'A guardar...' : eventToEdit ? 'Guardar' : 'Adicionar'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
