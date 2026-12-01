import React, { useMemo, useState } from 'react';
import { Check, Flame, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import {
  calculateHabitStreak,
  getWeekDateKeys,
  shiftDateKey,
  todayDateKey,
} from '../../lib/dates';
import type { HabitItem } from '../../types';
import { Modal } from '../ui/Modal';

const HABIT_COLORS = ['#10B981', '#0071E3', '#6366F1', '#F59E0B', '#EC4899', '#14B8A6'];

const HABIT_PRESETS = [
  { name: 'Estudar 2h', color: '#6366F1', targetPerWeek: 6 },
  { name: 'Ginásio / Treino', color: '#10B981', targetPerWeek: 4 },
  { name: 'Beber 2L Água', color: '#0071E3', targetPerWeek: 7 },
  { name: 'Ler 20 min', color: '#F59E0B', targetPerWeek: 5 },
];

export function HabitsSection() {
  const { household, repo, showToast } = useApp();
  const { habits } = useHub();

  const today = todayDateKey();
  const weekKeys = useMemo(() => getWeekDateKeys(today), [today]);

  const heatmapDays = useMemo(() => {
    const arr: string[] = [];
    for (let i = 69; i >= 0; i--) {
      arr.push(shiftDateKey(today, -i));
    }
    return arr;
  }, [today]);

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState(HABIT_COLORS[0]);
  const [targetPerWeek, setTargetPerWeek] = useState(7);
  const [saving, setSaving] = useState(false);

  const handleToggleDay = async (habit: HabitItem, dateKey: string) => {
    if (!household) return;
    const exists = habit.completedDates.includes(dateKey);
    const nextDates = exists
      ? habit.completedDates.filter((d) => d !== dateKey)
      : [...habit.completedDates, dateKey];

    try {
      await repo.saveHabit(
        household.id,
        {
          name: habit.name,
          icon: habit.icon,
          color: habit.color,
          targetPerWeek: habit.targetPerWeek,
          completedDates: nextDates,
          sortOrder: habit.sortOrder,
        },
        habit.id
      );
    } catch {
      showToast('Erro ao atualizar hábito.', 'error');
    }
  };

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!household || !name.trim()) return;
    setSaving(true);
    try {
      await repo.saveHabit(household.id, {
        name: name.trim(),
        icon: 'Flame',
        color,
        targetPerWeek,
        completedDates: [],
        sortOrder: habits.length,
      });
      setName('');
      setModalOpen(false);
      showToast('Hábito criado!');
    } catch {
      showToast('Não foi possível criar o hábito.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPreset = async (preset: (typeof HABIT_PRESETS)[number]) => {
    if (!household) return;
    try {
      await repo.saveHabit(household.id, {
        name: preset.name,
        icon: 'Flame',
        color: preset.color,
        targetPerWeek: preset.targetPerWeek,
        completedDates: [],
        sortOrder: habits.length,
      });
      showToast(`Hábito "${preset.name}" adicionado!`);
    } catch {
      showToast('Erro ao adicionar hábito.', 'error');
    }
  };

  const handleDelete = async (habit: HabitItem) => {
    if (!household) return;
    try {
      await repo.deleteHabit(household.id, habit.id);
      showToast(`"${habit.name}" removido.`, 'info');
    } catch {
      showToast('Erro ao apagar hábito.', 'error');
    }
  };

  const dailyIntensity = useMemo(() => {
    const map = new Map<string, number>();
    if (habits.length === 0) return map;
    for (const d of heatmapDays) {
      let done = 0;
      for (const h of habits) {
        if (h.completedDates.includes(d)) done++;
      }
      map.set(d, done / habits.length);
    }
    return map;
  }, [habits, heatmapDays]);

  const doneTodayCount = habits.filter((h) => h.completedDates.includes(today)).length;

  return (
    <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl tint-emerald flex items-center justify-center">
            <Flame className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-display text-[17px] font-bold text-[#1D1D1F] leading-tight">
              Hábitos & Streaks
            </h3>
            <p className="text-[12px] text-[#86868B]">
              {habits.length > 0
                ? `${doneTodayCount} de ${habits.length} cumpridos hoje`
                : 'Constrói consistência diária com sequências e mapa de calor'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="h-9 px-3.5 rounded-xl tint-emerald text-[12.5px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.4} />
          <span>Novo Hábito</span>
        </button>
      </div>

      {habits.length === 0 ? (
        <div className="surface-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-[13px] text-[#6E6E73]">
            <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Começa em 1 toque com sugestões populares:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {HABIT_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => handleQuickPreset(p)}
                className="px-3 py-2 rounded-xl surface-elevated hover:border-[#0071E3] text-[12.5px] font-semibold text-[#1D1D1F] inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                <span>+ {p.name}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {habits.map((h) => {
              const doneToday = h.completedDates.includes(today);
              const { current, best } = calculateHabitStreak(h.completedDates);
              const weekDone = weekKeys.filter((d) => h.completedDates.includes(d)).length;
              const weekdayLetters = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

              return (
                <div key={h.id} className="surface-panel rounded-2xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleDay(h, today)}
                        aria-label={`Marcar ${h.name} hoje`}
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer border"
                        style={
                          doneToday
                            ? { backgroundColor: h.color, borderColor: h.color, color: '#fff' }
                            : {
                                backgroundColor: 'transparent',
                                borderColor: `${h.color}77`,
                                color: h.color,
                              }
                        }
                      >
                        <Check className="w-4.5 h-4.5" strokeWidth={doneToday ? 3 : 2} />
                      </button>

                      <div className="min-w-0">
                        <p className="text-[14.5px] font-semibold text-[#1D1D1F] truncate">
                          {h.name}
                        </p>
                        <p className="text-[11.5px] text-[#6E6E73] tabular-nums">
                          {weekDone}/{h.targetPerWeek} esta semana · recorde {best}d
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="px-2.5 py-1 rounded-xl text-[12px] font-bold inline-flex items-center gap-1 tabular-nums"
                        style={{
                          backgroundColor: `${h.color}22`,
                          color: h.color,
                        }}
                      >
                        <Flame className="w-3.5 h-3.5" />
                        {current}d
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(h)}
                        title="Remover hábito"
                        className="w-7 h-7 rounded-lg hover:bg-red-500/15 text-[#86868B] hover:text-red-500 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {weekKeys.map((dk, idx) => {
                      const done = h.completedDates.includes(dk);
                      const isToday = dk === today;
                      return (
                        <button
                          key={dk}
                          type="button"
                          onClick={() => handleToggleDay(h, dk)}
                          title={dk}
                          className={`h-7 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                            isToday && !done ? 'ring-1 ring-[#0071E3]/60' : ''
                          }`}
                          style={
                            done
                              ? { backgroundColor: h.color, color: '#fff' }
                              : { backgroundColor: 'rgba(128,128,136,0.16)', color: '#9898A2' }
                          }
                        >
                          {weekdayLetters[idx]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mapa de Calor das últimas 10 semanas */}
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-[11.5px] text-[#86868B]">
              <span className="font-semibold">Consistência (últimos 70 dias)</span>
              <div className="flex items-center gap-1">
                <span>Menos</span>
                {[0, 0.35, 0.7, 1].map((lvl) => (
                  <span
                    key={lvl}
                    className="w-2.5 h-2.5 rounded-[3px]"
                    style={{
                      backgroundColor:
                        lvl === 0
                          ? 'rgba(128,128,136,0.2)'
                          : `rgba(16, 185, 129, ${0.28 + lvl * 0.72})`,
                    }}
                  />
                ))}
                <span>Mais</span>
              </div>
            </div>

            <div className="grid grid-cols-14 sm:grid-cols-[repeat(35,minmax(0,1fr))] gap-1">
              {heatmapDays.map((dk) => {
                const ratio = dailyIntensity.get(dk) ?? 0;
                return (
                  <div
                    key={dk}
                    title={`${dk}: ${Math.round(ratio * 100)}% cumprido`}
                    className="aspect-square rounded-[4px]"
                    style={{
                      backgroundColor:
                        ratio === 0
                          ? 'rgba(128,128,136,0.18)'
                          : `rgba(16, 185, 129, ${0.28 + ratio * 0.72})`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Modal Novo Hábito */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Novo Hábito"
        subtitle="Define uma rotina para acompanhar todos os dias"
        maxWidthClass="sm:max-w-md"
      >
        <form onSubmit={handleCreateHabit} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Nome do hábito
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Estudar 2h, Ginásio, Beber 2L Água..."
              className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14.5px]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Meta semanal ({targetPerWeek}x por semana)
            </label>
            <input
              type="range"
              min={1}
              max={7}
              value={targetPerWeek}
              onChange={(e) => setTargetPerWeek(Number(e.target.value))}
              className="w-full accent-[#0071E3] cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Cor
            </label>
            <div className="flex items-center gap-2">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full cursor-pointer transition-transform ${
                    color === c ? 'scale-110 ring-2 ring-offset-2 ring-[#0071E3]' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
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
              {saving ? 'A guardar...' : 'Criar Hábito'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
