import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckSquare,
  GraduationCap,
  RotateCcw,
  Sparkles,
  Volume2,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { detectBrandFromName } from '../../lib/brandLogos';
import { daysUntilDateKey, todayDateKey } from '../../lib/dates';
import { formatEuro, getCurrentMonthKey } from '../../lib/format';
import {
  parseSiriActionFromSearch,
  SIRI_TRIGGER_EVENT,
  speakPortuguese,
  type SiriAction,
} from '../../lib/siriShortcuts';
import type { MonthlyBillItem } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';

interface SiriOverlayHandlerProps {
  monthlyItems: MonthlyBillItem[];
  onOpenPrefilledQuick: (preset: {
    name: string;
    amount: number | null;
    accountId: string | null;
  }) => void;
}

interface OverlayBannerState {
  kind: 'confirm' | 'summary';
  title: string;
  subtitle: string;
  brandName?: string;
  amountLabel?: string;
  accent?: 'emerald' | 'blue' | 'amber';
  onUndo?: () => Promise<void>;
  speechText?: string;
  summaryMetrics?: {
    totalBalance: number;
    pendingBillsCount: number;
    pendingBillsSum: number;
    todayTasksCount: number;
    nextExamLabel: string | null;
  };
}

function normalizeStr(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function SiriOverlayHandler({
  monthlyItems,
  onOpenPrefilledQuick,
}: SiriOverlayHandlerProps) {
  const {
    household,
    bankAccounts,
    bankAccountsLoaded,
    categories,
    repo,
    showToast,
  } = useApp();
  const { tasks, calendarEvents } = useHub();

  const [overlay, setOverlay] = useState<OverlayBannerState | null>(null);
  const [undoing, setUndoing] = useState(false);
  const processedSearchRef = useRef(false);
  const dismissTimerRef = useRef<number | null>(null);

  const clearDismissTimer = () => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  };

  const closeOverlay = useCallback(() => {
    clearDismissTimer();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setOverlay(null);
  }, []);

  const executeAction = useCallback(
    async (action: SiriAction) => {
      if (!household) return;
      clearDismissTimer();

      const findCard = (cardHint: string) => {
        if (!cardHint) return null;
        const q = normalizeStr(cardHint);
        return (
          bankAccounts.find((a) => normalizeStr(a.name).includes(q)) ??
          bankAccounts.find((a) => normalizeStr(a.bankKey).includes(q)) ??
          null
        );
      };

      if (action.kind === 'expense') {
        const matchedCard = findCard(action.card);
        if (!action.auto || !action.amount || action.amount <= 0) {
          onOpenPrefilledQuick({
            name: action.name,
            amount: action.amount,
            accountId: matchedCard?.id ?? null,
          });
          return;
        }

        const brand = detectBrandFromName(action.name);
        const monthKey = getCurrentMonthKey();
        const defaultCat = categories.find((c) => {
          const n = normalizeStr(c.name);
          const nm = normalizeStr(action.name);
          if (/uber|bolt|galp|gasolin|combust/.test(nm)) return n.includes('carro');
          if (/farmac|wells|medic/.test(nm)) return n.includes('saude');
          return false;
        });

        try {
          const createdId = await repo.addQuickExpense(household.id, {
            templateId: null,
            name: action.name,
            icon: defaultCat?.icon ?? 'Sparkles',
            color: brand?.color ?? defaultCat?.color ?? '#0071E3',
            categoryId: defaultCat?.id ?? '',
            amount: action.amount,
            monthKey,
            notes: action.note || 'Registado via Siri / Atalhos',
            accountId: matchedCard?.id ?? null,
          });

          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate([15, 30, 15]);
            } catch {
              // ignore
            }
          }

          setOverlay({
            kind: 'confirm',
            title: action.name,
            subtitle: matchedCard
              ? `Registado via Siri · deduzido de ${matchedCard.name}`
              : 'Registado via Siri nos Gastos Rápidos',
            brandName: action.name,
            amountLabel: `-${formatEuro(action.amount)}`,
            accent: 'emerald',
            onUndo: async () => {
              await repo.deleteQuickExpense(household.id, createdId);
              showToast(`"${action.name}" anulado.`, 'info');
            },
          });

          dismissTimerRef.current = window.setTimeout(() => setOverlay(null), 5500);
        } catch (err) {
          console.error(err);
          showToast('Não foi possível registar o gasto via Siri.', 'error');
        }
        return;
      }

      if (action.kind === 'cash') {
        const cashAccount = bankAccounts.find((a) => a.bankKey === 'cash');
        if (!cashAccount) {
          showToast('Cria primeiro a tua Carteira física em Finanças.', 'info');
          return;
        }
        try {
          await repo.adjustBankAccountBalance(household.id, cashAccount.id, action.delta);
          setOverlay({
            kind: 'confirm',
            title: cashAccount.name,
            subtitle:
              action.delta > 0
                ? 'Adicionado à Carteira via Siri'
                : 'Subtraído da Carteira via Siri',
            amountLabel:
              action.delta > 0
                ? `+${formatEuro(action.delta)}`
                : `-${formatEuro(Math.abs(action.delta))}`,
            accent: action.delta > 0 ? 'emerald' : 'amber',
            onUndo: async () => {
              await repo.adjustBankAccountBalance(household.id, cashAccount.id, -action.delta);
              showToast('Ajuste na Carteira anulado.', 'info');
            },
          });
          dismissTimerRef.current = window.setTimeout(() => setOverlay(null), 5500);
        } catch {
          showToast('Erro ao atualizar a Carteira via Siri.', 'error');
        }
        return;
      }

      if (action.kind === 'task') {
        try {
          const createdId = await repo.saveTask(household.id, {
            title: action.title,
            bucket: action.bucket,
            priority: 'medium',
            dueDate: action.bucket === 'today' ? todayDateKey() : null,
            tag: action.tag || 'Pessoal',
            completed: false,
            completedAt: null,
            subtasks: [],
            notes: 'Criada via Siri / Atalhos',
          });
          setOverlay({
            kind: 'confirm',
            title: action.title,
            subtitle: 'Tarefa adicionada em Rotina · Hoje',
            accent: 'blue',
            onUndo: async () => {
              await repo.deleteTask(household.id, createdId);
              showToast('Tarefa anulada.', 'info');
            },
          });
          dismissTimerRef.current = window.setTimeout(() => setOverlay(null), 5500);
        } catch {
          showToast('Erro ao criar tarefa via Siri.', 'error');
        }
        return;
      }

      if (action.kind === 'summary') {
        const totalBalance = bankAccounts.reduce((s, a) => s + a.balance, 0);
        const pending = monthlyItems.filter((i) => !i.isPaid && i.bill.isActive);
        const pendingSum = pending.reduce((s, i) => s + i.effectiveAmount, 0);
        const todayTasksCount = tasks.filter((t) => !t.completed && t.bucket === 'today').length;
        const today = todayDateKey();
        const nextExam = calendarEvents
          .filter((ev) => !ev.completed && ev.kind.startsWith('uni_'))
          .map((ev) => ({ ev, diff: daysUntilDateKey(ev.date, today) }))
          .filter((x) => x.diff >= 0)
          .sort((a, b) => a.diff - b.diff)[0];

        const nextExamLabel = nextExam
          ? `${nextExam.ev.title} (${
              nextExam.diff === 0
                ? 'hoje'
                : nextExam.diff === 1
                ? 'amanhã'
                : `em ${nextExam.diff} dias`
            })`
          : null;

        const speechParts = [
          `Tens ${Math.round(totalBalance)} euros disponíveis nos teus cartões e carteira.`,
          pending.length > 0
            ? `Faltam ${pending.length} contas este mês no valor de ${Math.round(pendingSum)} euros.`
            : 'Todas as contas deste mês estão pagas.',
          todayTasksCount > 0
            ? `Tens ${todayTasksCount} ${todayTasksCount === 1 ? 'tarefa' : 'tarefas'} para hoje.`
            : 'Não tens tarefas pendentes para hoje.',
          nextExamLabel ? `Próxima avaliação: ${nextExamLabel}.` : '',
        ].filter(Boolean);

        const speechText = speechParts.join(' ');
        setOverlay({
          kind: 'summary',
          title: 'Resumo Instantâneo · Siri',
          subtitle: 'Panorama do teu Radar Pessoal agora mesmo',
          speechText,
          summaryMetrics: {
            totalBalance,
            pendingBillsCount: pending.length,
            pendingBillsSum: pendingSum,
            todayTasksCount,
            nextExamLabel,
          },
        });

        if (action.speak) {
          speakPortuguese(speechText);
        }
      }
    },
    [
      household,
      bankAccounts,
      categories,
      monthlyItems,
      tasks,
      calendarEvents,
      repo,
      showToast,
      onOpenPrefilledQuick,
    ]
  );

  // Processa URL ?siri=... ou ?quick=... 1 vez após carregar o espaço e os cartões
  useEffect(() => {
    if (!household?.id || !bankAccountsLoaded || processedSearchRef.current) return;
    const action = parseSiriActionFromSearch(window.location.search);
    if (!action) return;
    processedSearchRef.current = true;
    // Limpa os parâmetros da URL para não re-disparar no refresh
    window.history.replaceState({}, '', window.location.pathname + window.location.hash);
    void executeAction(action);
  }, [household?.id, bankAccountsLoaded, executeAction]);

  // Permite testar qualquer receita Siri a partir do modal
  useEffect(() => {
    const onTest = (e: Event) => {
      const custom = e as CustomEvent<SiriAction>;
      if (custom.detail) void executeAction(custom.detail);
    };
    window.addEventListener(SIRI_TRIGGER_EVENT, onTest);
    return () => window.removeEventListener(SIRI_TRIGGER_EVENT, onTest);
  }, [executeAction]);

  useEffect(() => () => clearDismissTimer(), []);

  if (!overlay || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-4 bg-black/55 backdrop-blur-md animate-fade-in"
      onClick={closeOverlay}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[30px] p-[1.5px] shadow-2xl animate-slide-up"
        style={{
          background:
            'linear-gradient(135deg, rgba(56,189,248,0.85) 0%, rgba(168,85,247,0.85) 50%, rgba(52,211,153,0.85) 100%)',
        }}
      >
        <div className="rounded-[28.5px] bg-[#101118]/96 text-white p-6 space-y-4 relative overflow-hidden">
          {/* Glow Siri no topo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 w-56 h-28 rounded-full opacity-45 blur-2xl"
            style={{
              background:
                'radial-gradient(circle, #38BDF8 0%, #A855F7 55%, transparent 75%)',
            }}
          />

          <button
            type="button"
            onClick={closeOverlay}
            aria-label="Fechar"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/75 flex items-center justify-center cursor-pointer z-10"
          >
            <X className="w-4 h-4" />
          </button>

          {overlay.kind === 'confirm' ? (
            <div className="flex flex-col items-center text-center space-y-3 pt-2 relative z-10">
              <div className="relative">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 ring-2 ring-emerald-400/60 flex items-center justify-center animate-pop-check">
                  {overlay.brandName ? (
                    <BrandAvatar billName={overlay.brandName} size="md" />
                  ) : (
                    <Check className="w-8 h-8 text-emerald-400" strokeWidth={2.8} />
                  )}
                </div>
                <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg">
                  <Check className="w-3.5 h-3.5" strokeWidth={3} />
                </span>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-sky-300 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  <span>Siri · Radar Pessoal</span>
                </p>
                <h3 className="font-display text-[21px] font-bold tracking-tight mt-0.5">
                  {overlay.title}
                </h3>
                {overlay.amountLabel && (
                  <p className="text-[28px] font-extrabold tabular-nums money-sensitive tracking-tight text-emerald-400 mt-1">
                    {overlay.amountLabel}
                  </p>
                )}
                <p className="text-[12.5px] text-white/65 mt-1">{overlay.subtitle}</p>
              </div>

              <div className="flex items-center gap-2 w-full pt-2">
                {overlay.onUndo && (
                  <button
                    type="button"
                    disabled={undoing}
                    onClick={async () => {
                      setUndoing(true);
                      try {
                        await overlay.onUndo?.();
                        closeOverlay();
                      } finally {
                        setUndoing(false);
                      }
                    }}
                    className="flex-1 h-10 rounded-xl bg-white/10 hover:bg-white/15 text-white/90 text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Desfazer</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeOverlay}
                  className="flex-1 h-10 rounded-xl bg-[#0A84FF] hover:bg-[#1E90FF] text-white text-[13px] font-semibold cursor-pointer"
                >
                  Perfeito
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 pt-1 relative z-10">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-sky-300 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  <span>Siri · Briefing Rápido</span>
                </p>
                <h3 className="font-display text-[20px] font-bold mt-0.5">{overlay.title}</h3>
              </div>

              {overlay.summaryMetrics && (
                <div className="space-y-2">
                  <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-3.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[13px] text-white/75">
                      <Wallet className="w-4 h-4 text-emerald-400" />
                      Saldo total
                    </span>
                    <strong className="text-[17px] tabular-nums money-sensitive text-emerald-400">
                      {formatEuro(overlay.summaryMetrics.totalBalance)}
                    </strong>
                  </div>

                  <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-3.5 flex items-center justify-between">
                    <span className="text-[13px] text-white/75">
                      Contas pendentes ({overlay.summaryMetrics.pendingBillsCount})
                    </span>
                    <strong className="text-[15px] tabular-nums money-sensitive text-amber-300">
                      {formatEuro(overlay.summaryMetrics.pendingBillsSum)}
                    </strong>
                  </div>

                  <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-3.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[13px] text-white/75">
                      <CheckSquare className="w-4 h-4 text-sky-400" />
                      Tarefas para hoje
                    </span>
                    <strong className="text-[15px] tabular-nums">
                      {overlay.summaryMetrics.todayTasksCount}
                    </strong>
                  </div>

                  {overlay.summaryMetrics.nextExamLabel && (
                    <div className="rounded-2xl bg-indigo-500/20 border border-indigo-400/30 p-3.5 flex items-center gap-2.5">
                      <GraduationCap className="w-4 h-4 text-indigo-300 shrink-0" />
                      <span className="text-[12.5px] text-indigo-100">
                        {overlay.summaryMetrics.nextExamLabel}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                {overlay.speechText && (
                  <button
                    type="button"
                    onClick={() => speakPortuguese(overlay.speechText!)}
                    className="flex-1 h-10 rounded-xl bg-white/12 hover:bg-white/18 text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4 text-sky-300" />
                    <span>Ouvir em voz alta</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeOverlay}
                  className="h-10 px-4 rounded-xl bg-[#0A84FF] text-white text-[13px] font-semibold cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
