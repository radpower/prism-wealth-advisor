import { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  GraduationCap,
  MapPin,
  Plus,
  Receipt,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { buildMonthlyBillItems } from '../../lib/billing';
import { downloadCalendarEventIcs } from '../../lib/calendarIcs';
import {
  buildMonthGrid,
  daysUntilDateKey,
  formatCountdownPt,
  formatDateShortPt,
  formatMonthYearPt,
  getWeekDateKeys,
  todayDateKey,
  toDateKey,
} from '../../lib/dates';
import { formatEuro } from '../../lib/format';
import type { CalendarEvent, CalendarEventKind, StudyStatus } from '../../types';
import {
  CalendarEventModal,
  EVENT_KIND_META,
  EventKindIcon,
  STUDY_STATUS_META,
} from './CalendarEventModal';

type ViewMode = 'month' | 'week' | 'upcoming';
type FilterGroup = 'all' | 'uni' | 'health' | 'personal';

const WEEKDAYS_HEADER = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const NEXT_STUDY_STATUS: Record<StudyStatus, StudyStatus> = {
  todo: 'reviewing',
  reviewing: 'done',
  done: 'todo',
};

const STUDY_TINT_CLASS: Record<StudyStatus, string> = {
  todo: 'tint-amber',
  reviewing: 'tint-indigo',
  done: 'tint-emerald',
};

export function AgendaSection() {
  const { household, bills, payments, categories, tx, repo, showToast } = useApp();
  const { calendarEvents, documents } = useHub();

  const today = todayDateKey();
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth0, setViewMonth0] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [filterGroup, setFilterGroup] = useState<FilterGroup>('all');
  const [showBillsInCal, setShowBillsInCal] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CalendarEvent | null>(null);
  const [defaultKind, setDefaultKind] = useState<CalendarEventKind>('uni_freq');

  const viewMonthKey = `${viewYear}-${String(viewMonth0 + 1).padStart(2, '0')}`;

  const monthBillDatesMap = useMemo(() => {
    const map = new Map<
      string,
      Array<{ id: string; name: string; amount: number; isPaid: boolean }>
    >();
    if (!showBillsInCal) return map;
    const items = buildMonthlyBillItems(bills, payments, categories, viewMonthKey);
    for (const item of items) {
      const dk = toDateKey(item.dueDate);
      const list = map.get(dk) ?? [];
      list.push({
        id: item.bill.id,
        name: item.bill.name,
        amount: item.effectiveAmount,
        isPaid: item.isPaid,
      });
      map.set(dk, list);
    }
    return map;
  }, [bills, payments, categories, viewMonthKey, showBillsInCal]);

  const filteredEvents = useMemo(() => {
    const docEvents: CalendarEvent[] = documents.map((d) => ({
      id: `doc-${d.id}`,
      title: `Validade: ${d.title}`,
      kind: 'personal',
      date: d.expiryDate,
      time: '',
      location: d.provider,
      course: '',
      weightPct: null,
      studyStatus: 'todo',
      color: '#EC4899',
      notes: d.notes || 'Documento / Garantia do Cofre',
      completed: false,
    }));
    const merged = [...calendarEvents, ...docEvents].sort((a, b) => a.date.localeCompare(b.date));
    if (filterGroup === 'all') return merged;
    return merged.filter((ev) => EVENT_KIND_META[ev.kind].group === filterGroup);
  }, [calendarEvents, documents, filterGroup]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [filteredEvents]);

  const upcomingUniAssessments = useMemo(() => {
    return calendarEvents
      .filter(
        (ev) =>
          EVENT_KIND_META[ev.kind].group === 'uni' &&
          !ev.completed &&
          daysUntilDateKey(ev.date, today) >= -1
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6);
  }, [calendarEvents, today]);

  const monthGrid = useMemo(() => buildMonthGrid(viewYear, viewMonth0), [viewYear, viewMonth0]);
  const weekKeys = useMemo(() => getWeekDateKeys(selectedDate), [selectedDate]);

  const upcoming14Days = useMemo(() => {
    return filteredEvents.filter((ev) => {
      const diff = daysUntilDateKey(ev.date, today);
      return diff >= 0 && diff <= 14;
    });
  }, [filteredEvents, today]);

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];
  const selectedDayBills = monthBillDatesMap.get(selectedDate) ?? [];

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth0 + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth0(dt.getMonth());
  };

  const openNewEvent = (kind: CalendarEventKind = 'uni_freq', dateStr = selectedDate) => {
    setEditTarget(null);
    setDefaultKind(kind);
    setSelectedDate(dateStr);
    setModalOpen(true);
  };

  const handleCycleStudyStatus = async (ev: CalendarEvent) => {
    if (!household) return;
    const next = NEXT_STUDY_STATUS[ev.studyStatus];
    try {
      await repo.saveCalendarEvent(
        household.id,
        {
          title: ev.title,
          kind: ev.kind,
          date: ev.date,
          time: ev.time,
          location: ev.location,
          course: ev.course,
          weightPct: ev.weightPct,
          studyStatus: next,
          color: ev.color,
          notes: ev.notes,
          completed: ev.completed,
        },
        ev.id
      );
      showToast(`"${ev.title}" marcado como: ${STUDY_STATUS_META[next].label}`, 'info');
    } catch {
      showToast('Não foi possível atualizar o estado.', 'error');
    }
  };

  const handleToggleCompleted = async (ev: CalendarEvent) => {
    if (!household) return;
    try {
      await repo.saveCalendarEvent(
        household.id,
        {
          title: ev.title,
          kind: ev.kind,
          date: ev.date,
          time: ev.time,
          location: ev.location,
          course: ev.course,
          weightPct: ev.weightPct,
          studyStatus: ev.studyStatus,
          color: ev.color,
          notes: ev.notes,
          completed: !ev.completed,
        },
        ev.id
      );
    } catch {
      showToast('Erro ao atualizar evento.', 'error');
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      {/* Cabeçalho limpo + Atalhos subtis */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#1D1D1F] leading-tight">
            {tx('Agenda & Assessments', 'Agenda & Avaliações')}
          </h2>
          <p className="text-[13.5px] text-[#6E6E73] mt-0.5">
            {tx(
              'Appointments, medical exams, university tests and due dates in one calendar.',
              'Consultas, exames médicos, frequências da uni e vencimentos num só calendário.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openNewEvent('uni_freq')}
            className="h-9 px-3 rounded-xl tint-indigo text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{tx('Exam', 'Frequência')}</span>
          </button>
          <button
            type="button"
            onClick={() => openNewEvent('health_consult')}
            className="h-9 px-3 rounded-xl tint-emerald text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
          >
            <Stethoscope className="w-3.5 h-3.5" />
            <span>{tx('Medical', 'Consulta')}</span>
          </button>
          <button
            type="button"
            onClick={() => openNewEvent('personal')}
            className="h-9 px-3.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-[#0071E3]/25 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.4} />
            <span>{tx('New Event', 'Novo Evento')}</span>
          </button>
        </div>
      </div>

      {/* #2 RADAR DE AVALIAÇÕES UNI (COUNTDOWNS) */}
      <section className="apple-card rounded-[26px] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl tint-indigo flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-[15px] font-bold text-[#1D1D1F] leading-tight">
                Radar de Avaliações (Uni)
              </h3>
              <p className="text-[11.5px] text-[#86868B]">
                Toca no estado para alternar Por estudar → A rever → Pronto
              </p>
            </div>
          </div>
          {upcomingUniAssessments.length > 0 && (
            <span className="text-[11.5px] font-semibold px-2.5 py-1 rounded-full tint-indigo tabular-nums">
              {upcomingUniAssessments.length}{' '}
              {upcomingUniAssessments.length === 1 ? 'avaliação' : 'avaliações'}
            </span>
          )}
        </div>

        {upcomingUniAssessments.length === 0 ? (
          <div className="surface-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl tint-indigo flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <p className="text-[13px] text-[#6E6E73]">
                Sem frequências, exames ou entregas marcadas. Adiciona a próxima avaliação para acompanhar a contagem decrescente aqui.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openNewEvent('uni_freq')}
              className="h-9 px-3.5 rounded-xl surface-elevated hover:opacity-90 text-[12.5px] font-semibold text-[#1D1D1F] shrink-0 cursor-pointer transition-opacity"
            >
              + Marcar frequência
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {upcomingUniAssessments.map((ev) => {
              const days = daysUntilDateKey(ev.date, today);
              const urgent = days >= 0 && days <= 3;
              const statusMeta = STUDY_STATUS_META[ev.studyStatus];
              const kindMeta = EVENT_KIND_META[ev.kind];
              return (
                <div
                  key={ev.id}
                  className={`rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 ${
                    urgent ? 'tint-amber' : 'surface-tile'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditTarget(ev);
                        setModalOpen(true);
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer group"
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: kindMeta.color }}
                        />
                        <span className="text-[11px] font-semibold text-[#6E6E73] uppercase tracking-wide">
                          {kindMeta.short}
                          {ev.weightPct !== null ? ` · ${ev.weightPct}%` : ''}
                        </span>
                      </div>
                      <p className="text-[14px] font-semibold text-[#1D1D1F] group-hover:text-[#0071E3] transition-colors truncate">
                        {ev.title}
                      </p>
                      {ev.course && (
                        <p className="text-[12px] text-[#6E6E73] truncate">{ev.course}</p>
                      )}
                    </button>

                    <span
                      className={`px-2.5 py-1 rounded-xl text-[11.5px] font-bold shrink-0 tabular-nums ${
                        days <= 1
                          ? 'tint-red'
                          : urgent
                          ? 'tint-amber'
                          : 'surface-elevated text-[#1D1D1F]'
                      }`}
                    >
                      {formatCountdownPt(days)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                    <div className="text-[11.5px] text-[#6E6E73] flex items-center gap-2 truncate">
                      <span>{formatDateShortPt(ev.date)}</span>
                      {ev.time && (
                        <span className="inline-flex items-center gap-0.5 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {ev.time}
                        </span>
                      )}
                      {ev.location && <span className="truncate">· {ev.location}</span>}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCycleStudyStatus(ev)}
                      title="Clica para mudar estado de estudo"
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer ${STUDY_TINT_CLASS[ev.studyStatus]}`}
                    >
                      {statusMeta.label}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* #1 CALENDÁRIO UNIFICADO INTELIGENTE */}
      <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
        {/* Controlos de vista e navegação */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Mês anterior"
              className="w-8 h-8 rounded-xl surface-tile flex items-center justify-center text-[#1D1D1F] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="font-display text-[17px] font-bold text-[#1D1D1F] min-w-[155px] text-center">
              {formatMonthYearPt(viewYear, viewMonth0)}
            </h3>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Mês seguinte"
              className="w-8 h-8 rounded-xl surface-tile flex items-center justify-center text-[#1D1D1F] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const n = new Date();
                setViewYear(n.getFullYear());
                setViewMonth0(n.getMonth());
                setSelectedDate(today);
              }}
              className="h-8 px-3 rounded-xl surface-tile text-[12px] font-semibold text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
            >
              Hoje
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex surface-pill-bar p-1 rounded-xl">
              {(
                [
                  { id: 'month', label: 'Mês' },
                  { id: 'week', label: 'Semana' },
                  { id: 'upcoming', label: 'Próximos 14d' },
                ] as Array<{ id: ViewMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
                    viewMode === m.id
                      ? 'surface-pill-active'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowBillsInCal((v) => !v)}
              className={`h-8 px-3 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                showBillsInCal ? 'tint-amber' : 'surface-tile text-[#6E6E73]'
              }`}
              title="Mostrar vencimentos das contas no calendário"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Contas</span>
            </button>
          </div>
        </div>

        {/* Filtros de categoria */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Tudo' },
              { id: 'uni', label: 'Universidade', dot: '#6366F1' },
              { id: 'health', label: 'Saúde', dot: '#10B981' },
              { id: 'personal', label: 'Pessoal', dot: '#0071E3' },
            ] as Array<{ id: FilterGroup; label: string; dot?: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterGroup(f.id)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                filterGroup === f.id
                  ? 'bg-[#0071E3] text-white shadow-xs shadow-[#0071E3]/25'
                  : 'surface-tile text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              {f.dot && (
                <span
                  className="w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: filterGroup === f.id ? '#FFFFFF' : f.dot,
                  }}
                />
              )}
              <span>{f.label}</span>
            </button>
          ))}
        </div>

        {/* VISTA MENSAL */}
        {viewMode === 'month' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <div className="grid grid-cols-7 gap-1.5 mb-1.5">
                {WEEKDAYS_HEADER.map((w) => (
                  <div
                    key={w}
                    className="text-center text-[11px] font-semibold uppercase tracking-wide text-[#86868B] py-1"
                  >
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {monthGrid.map((cell) => {
                  const dayEvents = eventsByDate.get(cell.dateKey) ?? [];
                  const dayBills = monthBillDatesMap.get(cell.dateKey) ?? [];
                  const isToday = cell.dateKey === today;
                  const isSelected = cell.dateKey === selectedDate;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateKey)}
                      className={`min-h-[60px] sm:min-h-[72px] p-1.5 sm:p-2 rounded-2xl text-left flex flex-col justify-between transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#0071E3]/14 border border-[#0071E3] ring-1 ring-[#0071E3]/30'
                          : isToday
                          ? 'surface-elevated border border-[#0071E3]/50'
                          : cell.inMonth
                          ? 'surface-tile'
                          : 'border border-transparent opacity-30'
                      }`}
                    >
                      <span
                        className={`text-[12px] font-semibold tabular-nums w-6 h-6 rounded-full flex items-center justify-center ${
                          isToday
                            ? 'bg-[#0071E3] text-white shadow-xs shadow-[#0071E3]/40'
                            : 'text-[#1D1D1F]'
                        }`}
                      >
                        {cell.day}
                      </span>

                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        {dayEvents.slice(0, 3).map((ev) => (
                          <span
                            key={ev.id}
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: ev.color }}
                            title={ev.title}
                          />
                        ))}
                        {dayBills.length > 0 && (
                          <span
                            className="w-2 h-2 rounded-full bg-amber-400"
                            title={`${dayBills.length} conta(s) a vencer`}
                          />
                        )}
                        {dayEvents.length > 3 && (
                          <span className="text-[9.5px] font-bold text-[#86868B] leading-none">
                            +{dayEvents.length - 3}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Painel lateral do Dia Selecionado */}
            <div className="surface-panel rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#86868B]">
                      Dia selecionado
                    </p>
                    <h4 className="font-display text-[17px] font-bold text-[#1D1D1F] mt-0.5">
                      {formatDateShortPt(selectedDate)}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewEvent('personal', selectedDate)}
                    className="h-8 px-3 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer shadow-xs shadow-[#0071E3]/25"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={2.4} />
                    <span>Adicionar</span>
                  </button>
                </div>

                {selectedDayEvents.length === 0 && selectedDayBills.length === 0 ? (
                  <div className="py-10 text-center">
                    <CalendarIcon className="w-7 h-7 text-[#86868B]/60 mx-auto mb-2" />
                    <p className="text-[13px] text-[#6E6E73]">Dia livre — nada agendado.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedDayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded-xl surface-elevated space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (ev.id.startsWith('doc-')) {
                                showToast('Edita a validade na aba Saúde & Notas → Cofre de Documentos.', 'info');
                                return;
                              }
                              setEditTarget(ev);
                              setModalOpen(true);
                            }}
                            className="flex items-start gap-2.5 min-w-0 text-left cursor-pointer group"
                          >
                            <span
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0 mt-0.5"
                              style={{ backgroundColor: ev.color }}
                            >
                              <EventKindIcon kind={ev.kind} className="w-3.5 h-3.5" />
                            </span>
                            <div className="min-w-0">
                              <p
                                className={`text-[13.5px] font-semibold leading-snug group-hover:text-[#0071E3] transition-colors ${
                                  ev.completed
                                    ? 'line-through text-[#86868B]'
                                    : 'text-[#1D1D1F]'
                                }`}
                              >
                                {ev.title}
                              </p>
                              <p className="text-[11.5px] text-[#6E6E73]">
                                {EVENT_KIND_META[ev.kind].short}
                                {ev.time ? ` · ${ev.time}` : ''}
                                {ev.location ? ` · ${ev.location}` : ''}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                downloadCalendarEventIcs(ev);
                                showToast('Evento (.ics) pronto para o Calendário do iPhone!');
                              }}
                              title="Adicionar ao Calendário do iPhone (.ics)"
                              className="w-7 h-7 rounded-lg surface-tile flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleCompleted(ev)}
                              title={ev.completed ? 'Reabrir' : 'Marcar concluído'}
                              className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                                ev.completed
                                  ? 'tint-emerald'
                                  : 'surface-tile text-[#6E6E73] hover:text-emerald-500'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {ev.notes && (
                          <p className="text-[11.5px] text-[#86868B] pl-9">{ev.notes}</p>
                        )}
                      </div>
                    ))}

                    {selectedDayBills.map((b) => (
                      <div
                        key={b.id}
                        className="p-3 rounded-xl tint-amber flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Receipt className="w-4 h-4 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold truncate">{b.name}</p>
                            <p className="text-[11px] opacity-80">
                              {b.isPaid ? 'Conta paga' : 'Vencimento de conta'}
                            </p>
                          </div>
                        </div>
                        <span className="text-[13px] font-bold tabular-nums money-sensitive shrink-0">
                          {formatEuro(b.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VISTA SEMANAL */}
        {viewMode === 'week' && (
          <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
            {weekKeys.map((dk) => {
              const evs = eventsByDate.get(dk) ?? [];
              const bs = monthBillDatesMap.get(dk) ?? [];
              const isToday = dk === today;
              return (
                <div
                  key={dk}
                  className={`rounded-2xl p-2.5 min-h-[155px] flex flex-col gap-2 ${
                    isToday
                      ? 'bg-[#0071E3]/10 border border-[#0071E3]/50'
                      : 'surface-panel'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[12px] font-bold ${
                        isToday ? 'text-[#0071E3]' : 'text-[#1D1D1F]'
                      }`}
                    >
                      {formatDateShortPt(dk)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openNewEvent('personal', dk)}
                      className="w-6 h-6 rounded-lg surface-tile flex items-center justify-center text-[#6E6E73] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1.5 flex-1">
                    {evs.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          setEditTarget(ev);
                          setModalOpen(true);
                        }}
                        className="w-full p-2 rounded-xl text-left text-white text-[11.5px] font-semibold leading-tight cursor-pointer hover:opacity-90 transition-opacity"
                        style={{ backgroundColor: ev.color }}
                      >
                        <p className="truncate">{ev.title}</p>
                        {ev.time && <p className="text-[10px] opacity-85">{ev.time}</p>}
                      </button>
                    ))}
                    {bs.map((b) => (
                      <div
                        key={b.id}
                        className="p-1.5 rounded-xl tint-amber text-[11px] font-semibold truncate"
                      >
                        € {b.name}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* VISTA PRÓXIMOS 14 DIAS */}
        {viewMode === 'upcoming' && (
          <div className="space-y-2">
            {upcoming14Days.length === 0 ? (
              <p className="text-center text-[13.5px] text-[#86868B] py-10">
                Sem eventos nos próximos 14 dias.
              </p>
            ) : (
              upcoming14Days.map((ev) => {
                const days = daysUntilDateKey(ev.date, today);
                return (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-2xl surface-tile flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditTarget(ev);
                        setModalOpen(true);
                      }}
                      className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: ev.color }}
                      >
                        <EventKindIcon kind={ev.kind} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                          {ev.title}
                        </p>
                        <p className="text-[12px] text-[#6E6E73] flex items-center gap-2 flex-wrap">
                          <span>{formatDateShortPt(ev.date)}</span>
                          {ev.time && <span>· {ev.time}</span>}
                          {ev.location && (
                            <span className="inline-flex items-center gap-0.5">
                              <MapPin className="w-3 h-3" />
                              {ev.location}
                            </span>
                          )}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-xl surface-elevated text-[12px] font-semibold text-[#1D1D1F] tabular-nums">
                        {formatCountdownPt(days)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          downloadCalendarEventIcs(ev);
                          showToast('Evento (.ics) exportado para o iPhone!');
                        }}
                        title="Exportar para Calendário (.ics)"
                        className="w-8 h-8 rounded-xl surface-elevated flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      <CalendarEventModal
        open={modalOpen}
        eventToEdit={editTarget}
        defaultDate={selectedDate}
        defaultKind={defaultKind}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
