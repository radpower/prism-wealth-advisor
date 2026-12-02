import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTime, formatEuro, MONTH_NAMES_PT, parseMonthKey } from '../../lib/format';
import type { QuickTemplate } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';
import { QuickAmountModal } from './QuickAmountModal';
import { QuickTemplateModal } from './QuickTemplateModal';

export function QuickExpensesSection() {
  const {
    household,
    quickTemplates,
    quickTemplatesLoaded,
    quickExpenses,
    prevQuickExpenses,
    prevMonthKey,
    selectedMonth,
    isPt,
    tx,
    repo,
    showToast,
  } = useApp();

  const [tappingId, setTappingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showAllLog, setShowAllLog] = useState(false);
  const [dragTplId, setDragTplId] = useState<string | null>(null);
  const [dragOverTplId, setDragOverTplId] = useState<string | null>(null);

  const handleReorderTemplates = async (fromId: string, toId: string) => {
    if (!household || fromId === toId) return;
    const list = [...quickTemplates];
    const fromIdx = list.findIndex((t) => t.id === fromId);
    const toIdx = list.findIndex((t) => t.id === toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    try {
      await Promise.all(
        list.map((t, idx) =>
          t.sortOrder !== idx
            ? repo.saveQuickTemplate(
                household.id,
                {
                  name: t.name,
                  icon: t.icon,
                  color: t.color,
                  categoryId: t.categoryId,
                  defaultAmount: t.defaultAmount,
                  isVariable: t.isVariable,
                  monthlyLimit: t.monthlyLimit,
                  sortOrder: idx,
                  accountId: t.accountId ?? null,
                },
                t.id
              )
            : Promise.resolve(t.id)
        )
      );
      showToast('Ordem dos atalhos guardada!', 'info');
    } catch {
      showToast('Não foi possível reordenar.', 'error');
    }
  };

  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [templateToEdit, setTemplateToEdit] = useState<QuickTemplate | null>(null);

  const [amountModalOpen, setAmountModalOpen] = useState(false);
  const [amountModalTemplate, setAmountModalTemplate] = useState<QuickTemplate | null>(null);

  const prevMonthShort = MONTH_NAMES_PT[parseMonthKey(prevMonthKey).month - 1]?.slice(0, 3) ?? 'Ant';

  // Estatísticas do mês atual por atalho
  const statsByTemplate = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const exp of quickExpenses) {
      if (!exp.templateId) continue;
      const cur = map.get(exp.templateId) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += exp.amount;
      map.set(exp.templateId, cur);
    }
    return map;
  }, [quickExpenses]);

  // Estatísticas do mês anterior por atalho (para comparação tipo "-2× vs Out")
  const prevStatsByTemplate = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const exp of prevQuickExpenses) {
      if (!exp.templateId) continue;
      const cur = map.get(exp.templateId) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += exp.amount;
      map.set(exp.templateId, cur);
    }
    return map;
  }, [prevQuickExpenses]);

  const monthQuickTotal = useMemo(
    () => quickExpenses.reduce((sum, e) => sum + e.amount, 0),
    [quickExpenses]
  );

  if (!household) return null;

  const handleTapTemplate = async (tpl: QuickTemplate) => {
    if (tappingId) return;

    if (tpl.isVariable || tpl.defaultAmount <= 0) {
      setAmountModalTemplate(tpl);
      setAmountModalOpen(true);
      return;
    }

    // 1 Toque Instantâneo com botão "Desfazer" no Toast!
    setTappingId(tpl.id);
    try {
      const createdId = await repo.addQuickExpense(household.id, {
        templateId: tpl.id,
        name: tpl.name,
        icon: tpl.icon,
        color: tpl.color,
        categoryId: tpl.categoryId,
        amount: tpl.defaultAmount,
        monthKey: selectedMonth,
        accountId: tpl.accountId ?? null,
      });

      const undoAction = {
        label: 'Desfazer',
        onClick: async () => {
          try {
            await repo.deleteQuickExpense(household.id, createdId);
            showToast(`"${tpl.name}" anulado.`, 'info');
          } catch {
            showToast('Não foi possível desfazer.', 'error');
          }
        },
      };

      const prev = statsByTemplate.get(tpl.id);
      const nextTotal = (prev?.total ?? 0) + tpl.defaultAmount;
      if (tpl.monthlyLimit && nextTotal > tpl.monthlyLimit) {
        showToast(
          `${tpl.name} (+${formatEuro(tpl.defaultAmount)}) · Limite de ${formatEuro(tpl.monthlyLimit)} ultrapassado!`,
          'info',
          undoAction
        );
      } else {
        showToast(`${tpl.name} registado (+${formatEuro(tpl.defaultAmount)})`, 'success', undoAction);
      }
    } catch (err) {
      console.error(err);
      showToast('Não foi possível registar o gasto.', 'error');
    } finally {
      setTappingId(null);
    }
  };

  const handleDeleteExpense = async (expenseId: string, name: string) => {
    if (deletingId) return;
    setDeletingId(expenseId);
    try {
      await repo.deleteQuickExpense(household.id, expenseId);
      showToast(`"${name}" removido.`, 'info');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível remover o registo.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSeedDefaults = async () => {
    if (seeding) return;
    setSeeding(true);
    try {
      await repo.seedDefaultQuickTemplates(household.id);
      showToast('Atalhos criados (Gasolina, IQOS, Café, Supermercado, Comer fora)!');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível criar os atalhos sugeridos.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const visibleLog = showAllLog ? quickExpenses : quickExpenses.slice(0, 3);

  return (
    <>
      <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                {tx('Quick Expenses', 'Gastos Rápidos')}
              </h2>
              <p className="text-[12px] text-[#6E6E73] tabular-nums">
                {quickExpenses.length === 0 ? (
                  tx('Tap a shortcut to log in 1 second', 'Toca num botão para registar em 1 segundo')
                ) : (
                  <>
                    {quickExpenses.length}{' '}
                    {isPt
                      ? quickExpenses.length === 1
                        ? 'registo no mês'
                        : 'registos no mês'
                      : quickExpenses.length === 1
                      ? 'entry this month'
                      : 'entries this month'}{' '}
                    ·{' '}
                    <span className="font-semibold text-[#1D1D1F] money-sensitive">
                      {formatEuro(monthQuickTotal)}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAmountModalTemplate(null);
                setAmountModalOpen(true);
              }}
              className="h-8 px-3 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[12.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>{tx('One-off', 'Compra Avulsa')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTemplateToEdit(null);
                setTemplateModalOpen(true);
              }}
              className="h-8 px-3 rounded-xl bg-[#0071E3]/10 hover:bg-[#0071E3]/15 text-[#0071E3] text-[12.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tx('Shortcut', 'Atalho')}</span>
            </button>
          </div>
        </div>

        {/* Grelha de Botões de 1 Toque estilo iOS Widgets */}
        {quickTemplatesLoaded && quickTemplates.length === 0 ? (
          <div className="rounded-2xl bg-[#F5F5F7] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[14px] font-semibold text-[#1D1D1F]">
                Cria os teus botões de 1 toque
              </p>
              <p className="text-[12.5px] text-[#6E6E73]">
                Carrega os atalhos prontos (Gasolina, IQOS, Café, Supermercado, Comer fora) e
                personaliza preços e limites quando quiseres.
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDefaults}
              className="shrink-0 h-10 px-4 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {seeding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>Carregar sugeridos</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {quickTemplates.map((tpl) => {
              const st = statsByTemplate.get(tpl.id) ?? { count: 0, total: 0 };
              const prevSt = prevStatsByTemplate.get(tpl.id);
              const countDiff = prevSt && prevSt.count > 0 ? st.count - prevSt.count : null;

              const hasLimit = Boolean(tpl.monthlyLimit && tpl.monthlyLimit > 0);
              const limitPct =
                hasLimit && tpl.monthlyLimit
                  ? Math.min(100, Math.round((st.total / tpl.monthlyLimit) * 100))
                  : 0;
              const isOverLimit = Boolean(
                hasLimit && tpl.monthlyLimit && st.total >= tpl.monthlyLimit
              );
              const isNearLimit = !isOverLimit && limitPct >= 75;
              const isTapping = tappingId === tpl.id;

              const barColor = isOverLimit ? '#EF4444' : isNearLimit ? '#F59E0B' : '#34C759';

              return (
                <div
                  key={tpl.id}
                  draggable
                  onDragStart={() => setDragTplId(tpl.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverTplId !== tpl.id) setDragOverTplId(tpl.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverTplId === tpl.id) setDragOverTplId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragTplId) void handleReorderTemplates(dragTplId, tpl.id);
                    setDragTplId(null);
                    setDragOverTplId(null);
                  }}
                  onDragEnd={() => {
                    setDragTplId(null);
                    setDragOverTplId(null);
                  }}
                  className={`group relative rounded-2xl bg-[#F5F5F7] hover:bg-[#ECECF0] transition-all p-3 flex flex-col justify-between gap-2.5 border ${
                    dragTplId === tpl.id ? 'opacity-45 scale-95' : ''
                  } ${
                    dragOverTplId === tpl.id && dragTplId !== tpl.id
                      ? 'border-[#0071E3] ring-2 ring-[#0071E3]/35'
                      : isOverLimit
                      ? 'border-red-300/80'
                      : isNearLimit
                      ? 'border-amber-300/80'
                      : 'border-transparent hover:border-black/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTemplateToEdit(tpl);
                      setTemplateModalOpen(true);
                    }}
                    title={`Editar ${tpl.name}`}
                    aria-label={`Editar atalho ${tpl.name}`}
                    className="absolute top-2 right-2 w-6 h-6 rounded-lg bg-white/80 hover:bg-white text-[#86868B] hover:text-[#1D1D1F] flex items-center justify-center opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer z-10"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(tappingId)}
                    onClick={() => handleTapTemplate(tpl)}
                    className="text-left w-full flex flex-col gap-2 active:scale-[0.96] transition-transform cursor-pointer focus:outline-none"
                  >
                    <div className="flex items-center gap-2 pr-5">
                      {isTapping ? (
                        <div
                          className="w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0 shadow-xs"
                          style={{ backgroundColor: `${tpl.color}20`, color: tpl.color }}
                        >
                          <Loader2 className="w-4 h-4 animate-spin" style={{ color: tpl.color }} />
                        </div>
                      ) : (
                        <BrandAvatar
                          billName={tpl.name}
                          categoryIcon={tpl.icon}
                          categoryColor={tpl.color}
                          size="md"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate leading-tight">
                          {tpl.name}
                        </p>
                        <p className="text-[11.5px] font-semibold text-[#0071E3] tabular-nums mt-0.5">
                          {tpl.isVariable ? '+ Valor' : `+ ${formatEuro(tpl.defaultAmount)}`}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums">
                        <span className="text-[#6E6E73] font-medium truncate">
                          {st.count > 0 ? (
                            <>
                              {st.count}× ·{' '}
                              <span className="money-sensitive">{formatEuro(st.total)}</span>
                            </>
                          ) : (
                            '0× no mês'
                          )}
                        </span>
                        {hasLimit && tpl.monthlyLimit ? (
                          <span
                            className={`font-semibold shrink-0 ${
                              isOverLimit
                                ? 'text-red-600'
                                : isNearLimit
                                ? 'text-amber-700'
                                : 'text-[#86868B]'
                            }`}
                          >
                            /{Math.round(tpl.monthlyLimit)}€
                          </span>
                        ) : countDiff !== null && countDiff !== 0 ? (
                          <span
                            className={`text-[10px] font-semibold shrink-0 ${
                              countDiff < 0 ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {countDiff > 0 ? `+${countDiff}×` : `${countDiff}×`} {prevMonthShort}
                          </span>
                        ) : null}
                      </div>

                      {hasLimit && (
                        <div className="h-1.5 w-full rounded-full bg-black/[0.08] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${limitPct}%`, backgroundColor: barColor }}
                          />
                        </div>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Últimos movimentos sempre visíveis (top 3) + expandir para ver todos */}
        {quickExpenses.length > 0 && (
          <div className="pt-2.5 border-t border-black/[0.05] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[#86868B]">
                Últimos movimentos
              </span>
              {quickExpenses.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllLog((v) => !v)}
                  className="text-[12px] font-medium text-[#0071E3] hover:text-[#0077ED] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>
                    {showAllLog ? 'Mostrar menos' : `Ver todos (${quickExpenses.length})`}
                  </span>
                  {showAllLog ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            <div
              className={`space-y-1.5 ${
                showAllLog ? 'max-h-64 overflow-y-auto no-scrollbar' : ''
              }`}
            >
              {visibleLog.map((exp) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[#F5F5F7]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BrandAvatar
                      billName={exp.name}
                      categoryIcon={exp.icon}
                      categoryColor={exp.color}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#1D1D1F] truncate">
                        {exp.name}
                        {exp.notes && (
                          <span className="text-[#86868B] font-normal"> · {exp.notes}</span>
                        )}
                      </p>
                      <p className="text-[11px] text-[#86868B]">{formatDateTime(exp.spentAt)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[13.5px] font-semibold text-[#1D1D1F] tabular-nums money-sensitive">
                      {formatEuro(exp.amount)}
                    </span>
                    <button
                      type="button"
                      disabled={deletingId === exp.id}
                      onClick={() => handleDeleteExpense(exp.id, exp.name)}
                      title="Remover registo"
                      aria-label={`Remover ${exp.name}`}
                      className="w-7 h-7 rounded-lg hover:bg-red-50 text-[#86868B] hover:text-red-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <QuickTemplateModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        templateToEdit={templateToEdit}
      />

      <QuickAmountModal
        open={amountModalOpen}
        template={amountModalTemplate}
        onClose={() => setAmountModalOpen(false)}
      />
    </>
  );
}
