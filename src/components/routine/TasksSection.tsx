import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Flag,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { formatDateShortPt } from '../../lib/dates';
import type { TaskBucket, TaskItem, TaskPriority } from '../../types';

const BUCKET_META: Record<TaskBucket, { label: string }> = {
  today: { label: 'Hoje' },
  week: { label: 'Esta Semana' },
  later: { label: 'Mais Tarde' },
};

const PRIORITY_META: Record<TaskPriority, { label: string; tint: string }> = {
  high: { label: 'Alta', tint: 'tint-red' },
  medium: { label: 'Média', tint: 'tint-amber' },
  low: { label: 'Baixa', tint: 'surface-elevated text-[#6E6E73]' },
};

const QUICK_TAGS = ['Faculdade', 'Pessoal', 'Saúde', 'Finanças'];

export function TasksSection() {
  const { household, repo, showToast } = useApp();
  const { tasks } = useHub();

  const [activeBucket, setActiveBucket] = useState<TaskBucket | 'all' | 'done'>('today');
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');
  const [newTag, setNewTag] = useState('Pessoal');
  const [newDueDate, setNewDueDate] = useState('');
  const [adding, setAdding] = useState(false);

  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dropBucket, setDropBucket] = useState<TaskBucket | null>(null);

  const counts = useMemo(() => {
    const open = tasks.filter((t) => !t.completed);
    return {
      today: open.filter((t) => t.bucket === 'today').length,
      week: open.filter((t) => t.bucket === 'week').length,
      later: open.filter((t) => t.bucket === 'later').length,
      all: open.length,
      done: tasks.filter((t) => t.completed).length,
    };
  }, [tasks]);

  const visibleTasks = useMemo(() => {
    if (activeBucket === 'done') return tasks.filter((t) => t.completed);
    if (activeBucket === 'all') return tasks.filter((t) => !t.completed);
    return tasks.filter((t) => !t.completed && t.bucket === activeBucket);
  }, [tasks, activeBucket]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!household || !newTitle.trim()) return;
    setAdding(true);
    try {
      const targetBucket: TaskBucket =
        activeBucket === 'week' || activeBucket === 'later' ? activeBucket : 'today';
      await repo.saveTask(household.id, {
        title: newTitle.trim(),
        bucket: targetBucket,
        priority: newPriority,
        dueDate: newDueDate || null,
        tag: newTag,
        completed: false,
        completedAt: null,
        subtasks: [],
        notes: '',
      });
      setNewTitle('');
      setNewDueDate('');
      showToast('Tarefa adicionada!');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível criar a tarefa.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleToggleTask = async (task: TaskItem) => {
    if (!household) return;
    try {
      await repo.saveTask(
        household.id,
        {
          title: task.title,
          bucket: task.bucket,
          priority: task.priority,
          dueDate: task.dueDate,
          tag: task.tag,
          completed: !task.completed,
          completedAt: !task.completed ? new Date().toISOString() : null,
          subtasks: task.subtasks,
          notes: task.notes,
        },
        task.id
      );
    } catch {
      showToast('Erro ao atualizar tarefa.', 'error');
    }
  };

  const handleMoveBucket = async (task: TaskItem, nextBucket: TaskBucket) => {
    if (!household || task.bucket === nextBucket) return;
    try {
      await repo.saveTask(
        household.id,
        {
          title: task.title,
          bucket: nextBucket,
          priority: task.priority,
          dueDate: task.dueDate,
          tag: task.tag,
          completed: task.completed,
          completedAt: task.completedAt,
          subtasks: task.subtasks,
          notes: task.notes,
        },
        task.id
      );
      showToast(`Movida para "${BUCKET_META[nextBucket].label}".`, 'info');
    } catch {
      showToast('Erro ao mover tarefa.', 'error');
    }
  };

  const handleToggleSubtask = async (task: TaskItem, subId: string) => {
    if (!household) return;
    const nextSubs = task.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s));
    try {
      await repo.saveTask(
        household.id,
        {
          title: task.title,
          bucket: task.bucket,
          priority: task.priority,
          dueDate: task.dueDate,
          tag: task.tag,
          completed: task.completed,
          completedAt: task.completedAt,
          subtasks: nextSubs,
          notes: task.notes,
        },
        task.id
      );
    } catch {
      showToast('Erro ao atualizar subtarefa.', 'error');
    }
  };

  const handleAddSubtask = async (task: TaskItem) => {
    if (!household || !subtaskDraft.trim()) return;
    const nextSubs = [
      ...task.subtasks,
      {
        id: `s-${Date.now().toString(36)}`,
        title: subtaskDraft.trim().slice(0, 120),
        done: false,
      },
    ];
    try {
      await repo.saveTask(
        household.id,
        {
          title: task.title,
          bucket: task.bucket,
          priority: task.priority,
          dueDate: task.dueDate,
          tag: task.tag,
          completed: task.completed,
          completedAt: task.completedAt,
          subtasks: nextSubs,
          notes: task.notes,
        },
        task.id
      );
      setSubtaskDraft('');
    } catch {
      showToast('Erro ao adicionar subtarefa.', 'error');
    }
  };

  const handleDeleteTask = async (task: TaskItem) => {
    if (!household) return;
    try {
      await repo.deleteTask(household.id, task.id);
      showToast('Tarefa removida.', 'info');
    } catch {
      showToast('Erro ao apagar tarefa.', 'error');
    }
  };

  return (
    <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl tint-blue flex items-center justify-center">
            <CheckSquare className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-display text-[17px] font-bold text-[#1D1D1F] leading-tight">
              Tarefas & Checklist
            </h3>
            <p className="text-[12px] text-[#86868B]">
              Organiza o que tens para hoje, esta semana ou mais tarde.
            </p>
          </div>
        </div>

        {/* Filtros de balde */}
        <div className="flex flex-wrap items-center gap-1 surface-pill-bar p-1 rounded-2xl">
          {(
            [
              { id: 'today', label: 'Hoje', count: counts.today },
              { id: 'week', label: 'Esta Semana', count: counts.week },
              { id: 'later', label: 'Mais Tarde', count: counts.later },
              { id: 'all', label: 'Todas', count: counts.all },
              { id: 'done', label: 'Feitas', count: counts.done },
            ] as Array<{ id: TaskBucket | 'all' | 'done'; label: string; count: number }>
          ).map((b) => {
            const isBucketTarget = b.id === 'today' || b.id === 'week' || b.id === 'later';
            const isDropHighlight = isBucketTarget && dropBucket === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveBucket(b.id)}
                onDragOver={(e) => {
                  if (!isBucketTarget || !dragTaskId) return;
                  e.preventDefault();
                  setDropBucket(b.id as TaskBucket);
                }}
                onDragLeave={() => {
                  if (dropBucket === b.id) setDropBucket(null);
                }}
                onDrop={(e) => {
                  if (!isBucketTarget || !dragTaskId) return;
                  e.preventDefault();
                  const taskObj = tasks.find((t) => t.id === dragTaskId);
                  if (taskObj) void handleMoveBucket(taskObj, b.id as TaskBucket);
                  setDragTaskId(null);
                  setDropBucket(null);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  isDropHighlight
                    ? 'bg-[#0071E3] text-white ring-2 ring-[#0071E3]/40 scale-105'
                    : activeBucket === b.id
                    ? 'surface-pill-active'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                <span>{b.label}</span>
                {b.count > 0 && (
                  <span className="text-[10.5px] px-1.5 py-0.2 rounded-full bg-black/[0.08] dark:bg-white/[0.1] tabular-nums">
                    {b.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Formulário rápido de 1 linha */}
      <form onSubmit={handleQuickAdd} className="surface-panel p-3.5 rounded-2xl space-y-2.5">
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={140}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Adicionar tarefa... (ex: Imprimir sebenta, Renovar passe, Enviar email)"
            className="flex-1 px-3.5 py-2.5 rounded-xl surface-input text-[14px]"
          />
          <button
            type="submit"
            disabled={adding || !newTitle.trim()}
            className="h-[42px] px-4 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0 shadow-xs shadow-[#0071E3]/25"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span className="hidden sm:inline">Adicionar</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
          <div className="inline-flex items-center gap-1">
            {(['high', 'medium', 'low'] as TaskPriority[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setNewPriority(p)}
                className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer transition-all ${
                  newPriority === p
                    ? PRIORITY_META[p].tint
                    : 'text-[#86868B] hover:text-[#1D1D1F]'
                }`}
              >
                <Flag className="w-3 h-3" />
                {PRIORITY_META[p].label}
              </button>
            ))}
          </div>

          <span className="text-[#86868B]/30">|</span>

          <div className="inline-flex items-center gap-1 flex-wrap">
            {QUICK_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setNewTag(t)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-all ${
                  newTag === t
                    ? 'bg-[#0071E3] text-white'
                    : 'surface-elevated text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={newDueDate}
            onChange={(e) => setNewDueDate(e.target.value)}
            title="Data limite opcional"
            className="ml-auto px-2.5 py-1 rounded-lg surface-input text-[11.5px]"
          />
        </div>
      </form>

      {/* Lista de Tarefas */}
      {visibleTasks.length === 0 ? (
        <div className="surface-panel rounded-2xl py-8 text-center">
          <p className="text-[13.5px] text-[#86868B]">
            {activeBucket === 'done'
              ? 'Ainda não concluíste nenhuma tarefa.'
              : 'Tudo limpo nesta lista!'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visibleTasks.map((task) => {
            const expanded = expandedTaskId === task.id;
            const pMeta = PRIORITY_META[task.priority];
            const subsDone = task.subtasks.filter((s) => s.done).length;

            return (
              <div
                key={task.id}
                draggable={!task.completed}
                onDragStart={() => setDragTaskId(task.id)}
                onDragEnd={() => {
                  setDragTaskId(null);
                  setDropBucket(null);
                }}
                className={`surface-tile rounded-2xl p-3 ${
                  dragTaskId === task.id ? 'opacity-50 scale-[0.98]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task)}
                      aria-label={task.completed ? 'Reabrir tarefa' : 'Concluir tarefa'}
                      className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        task.completed
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-[#86868B]/60 hover:border-[#0071E3]'
                      }`}
                    >
                      {task.completed && <Check className="w-3 h-3" strokeWidth={3} />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[14px] font-medium leading-snug ${
                          task.completed
                            ? 'line-through text-[#86868B]'
                            : 'text-[#1D1D1F]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span
                          className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-md ${pMeta.tint}`}
                        >
                          {pMeta.label}
                        </span>
                        {task.tag && (
                          <span className="text-[10.5px] font-medium px-2 py-0.5 rounded-md surface-elevated text-[#6E6E73]">
                            {task.tag}
                          </span>
                        )}
                        {task.dueDate && (
                          <span className="text-[11px] text-[#6E6E73]">
                            · {formatDateShortPt(task.dueDate)}
                          </span>
                        )}
                        {task.subtasks.length > 0 && (
                          <span className="text-[11px] text-[#0071E3] font-semibold tabular-nums">
                            · {subsDone}/{task.subtasks.length} passos
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!task.completed && (
                      <select
                        value={task.bucket}
                        onChange={(e) => handleMoveBucket(task, e.target.value as TaskBucket)}
                        aria-label="Mover tarefa"
                        className="text-[11px] font-semibold surface-input rounded-lg px-2 py-1 cursor-pointer"
                      >
                        <option value="today">Hoje</option>
                        <option value="week">Semana</option>
                        <option value="later">Depois</option>
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setExpandedTaskId(expanded ? null : task.id);
                        setSubtaskDraft('');
                      }}
                      title="Subtarefas"
                      className="w-7 h-7 rounded-lg surface-elevated flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
                    >
                      {expanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task)}
                      title="Apagar tarefa"
                      className="w-7 h-7 rounded-lg hover:bg-red-500/15 flex items-center justify-center text-[#86868B] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Subtarefas expansíveis */}
                {expanded && (
                  <div className="mt-3 pl-7 space-y-2 border-t border-black/[0.06] dark:border-white/[0.08] pt-2.5">
                    {task.subtasks.map((s) => (
                      <label
                        key={s.id}
                        className="flex items-center gap-2 text-[13px] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={s.done}
                          onChange={() => handleToggleSubtask(task, s.id)}
                          className="w-3.5 h-3.5 accent-[#0071E3] cursor-pointer"
                        />
                        <span className={s.done ? 'line-through text-[#86868B]' : 'text-[#1D1D1F]'}>
                          {s.title}
                        </span>
                      </label>
                    ))}

                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        maxLength={120}
                        value={subtaskDraft}
                        onChange={(e) => setSubtaskDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleAddSubtask(task);
                          }
                        }}
                        placeholder="Adicionar passo / subtarefa..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg surface-input text-[12.5px]"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSubtask(task)}
                        className="px-3 py-1.5 rounded-lg bg-[#0071E3] text-white text-[12px] font-semibold cursor-pointer"
                      >
                        + Passo
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
