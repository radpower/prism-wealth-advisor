import React, { useMemo } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckSquare,
  Flame,
  GraduationCap,
  Pill,
  Receipt,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import {
  daysUntilDateKey,
  formatCountdownPt,
  formatDateShortPt,
  todayDateKey,
} from '../../lib/dates';
import { formatEuro } from '../../lib/format';
import type { HubSection, MonthlyBillItem } from '../../types';
import { EVENT_KIND_META } from '../agenda/CalendarEventModal';
import { WeeklyCashReminder } from './WeeklyCashReminder';

interface TodayBriefingCardProps {
  monthlyItems: MonthlyBillItem[];
  onNavigateHub: (section: HubSection) => void;
}

export function TodayBriefingCard({
  monthlyItems,
  onNavigateHub,
}: TodayBriefingCardProps) {
  const { tx, isPt } = useApp();
  const { calendarEvents, tasks, habits, healthEntries } = useHub();
  const today = todayDateKey();

  const todayEvents = useMemo(
    () => calendarEvents.filter((ev) => ev.date === today && !ev.completed),
    [calendarEvents, today]
  );

  const nextUniEvent = useMemo(() => {
    return (
      calendarEvents
        .filter(
          (ev) =>
            EVENT_KIND_META[ev.kind].group === 'uni' &&
            !ev.completed &&
            daysUntilDateKey(ev.date, today) >= 0
        )
        .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
    );
  }, [calendarEvents, today]);

  const nextAnyEvent = useMemo(() => {
    return (
      calendarEvents
        .filter((ev) => !ev.completed && daysUntilDateKey(ev.date, today) >= 0)
        .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
    );
  }, [calendarEvents, today]);

  const todayTasksOpen = useMemo(
    () => tasks.filter((t) => !t.completed && t.bucket === 'today'),
    [tasks]
  );

  const habitsToday = useMemo(() => {
    const done = habits.filter((h) => h.completedDates.includes(today)).length;
    return { done, total: habits.length };
  }, [habits, today]);

  const pendingMedsToday = useMemo(
    () =>
      healthEntries.filter(
        (e) => e.entryType === 'medication' && e.active && !e.takenDates.includes(today)
      ),
    [healthEntries, today]
  );

  const dueSoonBills = useMemo(
    () =>
      monthlyItems.filter(
        (i) => !i.isPaid && i.daysUntilDue >= 0 && i.daysUntilDue <= 7
      ),
    [monthlyItems]
  );

  const dueSoonTotal = dueSoonBills.reduce((s, i) => s + i.effectiveAmount, 0);

  const handleSpotlightMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <section
      aria-label={tx('My Day Briefing', 'Briefing O Meu Dia')}
      className="apple-card border-beam-card rounded-[24px] p-3.5 sm:p-4"
    >
      <div className="flex items-center justify-between gap-2 mb-3 px-0.5">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#0071E3]" />
          <h3 className="font-display text-[13px] font-bold tracking-[0.02em] text-[#1D1D1F] uppercase">
            {tx('My Day', 'O Meu Dia')}
          </h3>
          <span className="text-[12px] text-[#86868B] hidden sm:inline">
            · {formatDateShortPt(today)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onNavigateHub('agenda')}
          className="text-[12px] font-semibold text-[#0071E3] hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <span>{tx('Open Agenda', 'Abrir Agenda')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <WeeklyCashReminder />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 stagger-children">
        {/* 1. Agenda Hoje / Próximo evento */}
        <button
          type="button"
          onClick={() => onNavigateHub('agenda')}
          onMouseMove={handleSpotlightMove}
          className="surface-tile spotlight-tile rounded-2xl p-3 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-semibold text-[#6E6E73] inline-flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-[#0071E3]" />
              Agenda
            </span>
            {todayEvents.length > 0 && (
              <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md tint-blue tabular-nums">
                {todayEvents.length} {tx('today', 'hoje')}
              </span>
            )}
          </div>
          {todayEvents.length > 0 ? (
            <>
              <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate">
                {todayEvents[0].title}
              </p>
              <p className="text-[11.5px] text-[#86868B] truncate">
                {todayEvents[0].time
                  ? `${tx('Today at', 'Hoje às')} ${todayEvents[0].time}`
                  : tx('Today', 'Hoje')}
                {todayEvents.length > 1 ? ` · +${todayEvents.length - 1}` : ''}
              </p>
            </>
          ) : nextAnyEvent ? (
            <>
              <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate">
                {nextAnyEvent.title}
              </p>
              <p className="text-[11.5px] text-[#86868B] truncate">
                {formatCountdownPt(daysUntilDateKey(nextAnyEvent.date, today))} ·{' '}
                {formatDateShortPt(nextAnyEvent.date)}
              </p>
            </>
          ) : (
            <>
              <p className="text-[13.5px] font-semibold text-[#1D1D1F]">
                {tx('Free day', 'Dia livre')}
              </p>
              <p className="text-[11.5px] text-[#86868B]">
                {tx('+ Add appointment or exam', '+ Marcar consulta ou exame')}
              </p>
            </>
          )}
        </button>

        {/* 2. Próxima Frequência / Exame Uni */}
        <button
          type="button"
          onClick={() => onNavigateHub('agenda')}
          onMouseMove={handleSpotlightMove}
          className="surface-tile spotlight-tile rounded-2xl p-3 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-semibold text-[#6E6E73] inline-flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-indigo-400" />
              {tx('University', 'Universidade')}
            </span>
            {nextUniEvent && (
              <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md tint-indigo tabular-nums">
                {formatCountdownPt(daysUntilDateKey(nextUniEvent.date, today))}
              </span>
            )}
          </div>
          {nextUniEvent ? (
            <>
              <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate">
                {nextUniEvent.title}
              </p>
              <p className="text-[11.5px] text-[#86868B] truncate">
                {nextUniEvent.course || formatDateShortPt(nextUniEvent.date)}
                {nextUniEvent.weightPct !== null ? ` · ${nextUniEvent.weightPct}%` : ''}
              </p>
            </>
          ) : (
            <>
              <p className="text-[13.5px] font-semibold text-[#1D1D1F]">
                {tx('No upcoming exams', 'Sem avaliações')}
              </p>
              <p className="text-[11.5px] text-[#86868B]">
                {tx('+ Add exam or deadline', '+ Adicionar frequência / exame')}
              </p>
            </>
          )}
        </button>

        {/* 3. Tarefas & Hábitos Hoje */}
        <button
          type="button"
          onClick={() => onNavigateHub('routine')}
          onMouseMove={handleSpotlightMove}
          className="surface-tile spotlight-tile rounded-2xl p-3 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-semibold text-[#6E6E73] inline-flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />
              {tx('Routine Today', 'Rotina Hoje')}
            </span>
            {habitsToday.total > 0 && (
              <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md tint-emerald inline-flex items-center gap-0.5 tabular-nums">
                <Flame className="w-3 h-3" />
                {habitsToday.done}/{habitsToday.total}
              </span>
            )}
          </div>
          <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate">
            {todayTasksOpen.length === 0
              ? tx('Today’s tasks done', 'Tarefas de hoje em dia')
              : isPt
              ? `${todayTasksOpen.length} ${todayTasksOpen.length === 1 ? 'tarefa' : 'tarefas'} para hoje`
              : `${todayTasksOpen.length} ${todayTasksOpen.length === 1 ? 'task' : 'tasks'} for today`}
          </p>
          <p className="text-[11.5px] text-[#86868B] truncate">
            {todayTasksOpen[0]?.title ||
              (habitsToday.total > 0
                ? tx('Keep your daily streak going', 'Continua a tua sequência diária')
                : tx('+ Create tasks or habits', '+ Criar tarefas ou hábitos'))}
          </p>
        </button>

        {/* 4. Medicação pendente hoje OU Contas a vencer */}
        {pendingMedsToday.length > 0 ? (
          <button
            type="button"
            onClick={() => onNavigateHub('wellness')}
            className="tint-emerald rounded-2xl p-3 text-left transition-opacity hover:opacity-90 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-semibold inline-flex items-center gap-1.5">
                <Pill className="w-3.5 h-3.5" />
                {tx('Medication Today', 'Medicação Hoje')}
              </span>
              <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/10 tabular-nums">
                {pendingMedsToday.length} {tx('to take', 'por tomar')}
              </span>
            </div>
            <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate">
              {pendingMedsToday[0].title}
            </p>
            <p className="text-[11.5px] text-[#6E6E73] truncate">
              {pendingMedsToday[0].schedule || tx('Tap to mark as taken', 'Toca para marcar como tomado')}
            </p>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigateHub('wellness')}
            onMouseMove={handleSpotlightMove}
            className="surface-tile spotlight-tile rounded-2xl p-3 text-left cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-semibold text-[#6E6E73] inline-flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-amber-500" />
                {tx('Bills (7 days)', 'Contas 7 dias')}
              </span>
              {dueSoonBills.length > 0 && (
                <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md tint-amber tabular-nums">
                  {dueSoonBills.length}
                </span>
              )}
            </div>
            <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate money-sensitive">
              {dueSoonBills.length === 0
                ? tx('No upcoming bills', 'Sem contas a vencer')
                : `${formatEuro(dueSoonTotal)} ${tx('unpaid', 'por pagar')}`}
            </p>
            <p className="text-[11.5px] text-[#86868B] truncate">
              {dueSoonBills[0]
                ? `${tx('Next:', 'Próxima:')} ${dueSoonBills[0].bill.name}`
                : tx('Health & Notes ready →', 'Saúde & Notas disponíveis →')}
            </p>
          </button>
        )}
      </div>
    </section>
  );
}
