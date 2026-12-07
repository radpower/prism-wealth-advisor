import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Calculator,
  CalendarDays,
  CheckSquare,
  Download,
  ExternalLink,
  Eye,
  HandCoins,
  HeartPulse,
  Landmark,
  LayoutGrid,
  PieChart,
  PiggyBank,
  Plus,
  Search,
  StickyNote,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { downloadJsonBackup } from '../../lib/backupJson';
import { formatDateShortPt } from '../../lib/dates';
import { formatEuro, getSafeExternalUrl } from '../../lib/format';
import type { Bill, HubSection, QuickTemplate } from '../../types';
import { BrandAvatar } from '../ui/BrandAvatar';
import { CategoryIcon } from '../ui/Icon';
import type { AppTab } from './MobileBottomNav';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onNavigateHub: (section: HubSection) => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenNewBill: () => void;
  onEditBill: (bill: Bill) => void;
  onOpenCanIBuy: () => void;
  onOpenQuickAmount: (template: QuickTemplate | null) => void;
  onOpenAnnual: () => void;
  onOpenIrs: () => void;
  onOpenIncomes: () => void;
}

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  searchTokens: string;
  icon: React.ReactNode;
  run: () => void | Promise<void>;
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function CommandPaletteModal({
  open,
  onClose,
  onNavigateHub,
  onNavigateTab,
  onOpenNewBill,
  onEditBill,
  onOpenCanIBuy,
  onOpenQuickAmount,
  onOpenAnnual,
  onOpenIrs,
  onOpenIncomes,
}: CommandPaletteModalProps) {
  const {
    household,
    selectedMonth,
    categories,
    bills,
    payments,
    quickTemplates,
    quickExpenses,
    savingsGoals,
    incomes,
    splits,
    bankAccounts,
    investments,
    privacyMode,
    togglePrivacyMode,
    repo,
    showToast,
  } = useApp();
  const { calendarEvents, tasks, healthEntries, habits, notes, documents, shoppingItems } =
    useHub();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const commands = useMemo<CommandItem[]>(() => {
    if (!household) return [];

    const list: CommandItem[] = [
      {
        id: 'act-can-i-buy',
        group: 'Ações Rápidas',
        label: 'Simulador "Posso Comprar Isto?"',
        hint: 'Ver impacto no Saldo Livre e €/dia',
        searchTokens: 'posso comprar simulador calculadora preco',
        icon: <Calculator className="w-4 h-4 text-[#0071E3]" />,
        run: () => onOpenCanIBuy(),
      },
      {
        id: 'act-quick-custom',
        group: 'Ações Rápidas',
        label: 'Registar Gasto Rápido Avulso',
        hint: 'Compra pontual do dia a dia',
        searchTokens: 'gasto rapido avulso compra despesa',
        icon: <Zap className="w-4 h-4 text-amber-500" />,
        run: () => onOpenQuickAmount(null),
      },
      {
        id: 'act-new-bill',
        group: 'Ações Rápidas',
        label: 'Adicionar Nova Conta / Subscrição',
        hint: 'Conta fixa, variável ou anual',
        searchTokens: 'nova conta subscricao fatura adicionar',
        icon: <Plus className="w-4 h-4 text-[#0071E3]" />,
        run: () => onOpenNewBill(),
      },
      {
        id: 'act-incomes',
        group: 'Ações Rápidas',
        label: 'Gerir Entradas & Orçamento do Mês',
        hint: 'Salário, bolsa, dinheiro disponível',
        searchTokens: 'entradas orcamento salario bolsa rendimento',
        icon: <Wallet className="w-4 h-4 text-emerald-600" />,
        run: () => onOpenIncomes(),
      },
      {
        id: 'act-privacy',
        group: 'Ações Rápidas',
        label: privacyMode ? 'Mostrar Valores (€)' : 'Ativar Modo Privacidade (Ocultar €)',
        hint: 'Desfoca saldos no ecrã',
        searchTokens: 'privacidade olho esconder ocultar valores blur',
        icon: <Eye className="w-4 h-4 text-[#6E6E73]" />,
        run: () => {
          togglePrivacyMode();
          showToast(
            privacyMode ? 'Valores visíveis novamente.' : 'Modo Privacidade ativo.',
            'info'
          );
        },
      },
      {
        id: 'act-annual',
        group: 'Ações Rápidas',
        label: 'Abrir Vista Anual (12 meses)',
        searchTokens: 'vista anual ano grafico picos',
        icon: <BarChart3 className="w-4 h-4 text-[#0071E3]" />,
        run: () => onOpenAnnual(),
      },
      {
        id: 'act-irs',
        group: 'Ações Rápidas',
        label: 'Organizador de IRS & e-Fatura',
        searchTokens: 'irs efatura financas deducoes impostos',
        icon: <Landmark className="w-4 h-4 text-emerald-600" />,
        run: () => onOpenIrs(),
      },
      {
        id: 'act-backup',
        group: 'Ações Rápidas',
        label: 'Descarregar Cópia de Segurança (JSON)',
        searchTokens: 'backup copia seguranca exportar json',
        icon: <Download className="w-4 h-4 text-[#6E6E73]" />,
        run: () => {
          downloadJsonBackup({
            household,
            selectedMonth,
            categories,
            bills,
            payments,
            quickTemplates,
            quickExpenses,
            savingsGoals,
            incomes,
            splits,
            bankAccounts,
            calendarEvents,
            tasks,
            healthEntries,
            habits,
            notes,
            documents,
            shoppingItems,
          });
          showToast('Cópia de segurança completa (.json) descarregada!');
        },
      },
    ];

    // Atalhos de Gastos Rápidos (executa direto com Enter!)
    for (const tpl of quickTemplates) {
      list.push({
        id: `tpl-${tpl.id}`,
        group: 'Gastos Rápidos (1 Toque)',
        label: `Registar ${tpl.name}`,
        hint: tpl.isVariable ? 'Pedir valor' : `+ ${formatEuro(tpl.defaultAmount)} imediato`,
        searchTokens: `${tpl.name} gasto rapido`,
        icon: <CategoryIcon name={tpl.icon} className="w-4 h-4" style={{ color: tpl.color }} />,
        run: async () => {
          if (tpl.isVariable || tpl.defaultAmount <= 0) {
            onOpenQuickAmount(tpl);
            return;
          }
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
          showToast(`${tpl.name} registado (+${formatEuro(tpl.defaultAmount)})`, 'success', {
            label: 'Desfazer',
            onClick: async () => {
              await repo.deleteQuickExpense(household.id, createdId);
              showToast(`"${tpl.name}" anulado.`, 'info');
            },
          });
        },
      });
    }

    // Posições de Investimentos
    for (const inv of investments) {
      list.push({
        id: `inv-${inv.id}`,
        group: 'Investimentos',
        label: `${inv.symbol} · ${inv.name}`,
        hint: `${inv.broker || inv.assetType.toUpperCase()} · ${inv.quantity} un.`,
        searchTokens: `${inv.symbol} ${inv.name} ${inv.broker} ${inv.tradingViewSymbol} investimento`,
        icon: <TrendingUp className="w-4 h-4" style={{ color: inv.color }} />,
        run: () => onNavigateHub('investments'),
      });
    }

    // Navegação entre áreas principais e separadores
    list.push(
      {
        id: 'hub-investments',
        group: 'Áreas Principais',
        label: 'Ir para Investimentos & TradingView',
        hint: 'Carteira, ETFs, Ações, Cripto, APIs e Gráficos',
        searchTokens: 'investimentos trading tradingview bolsa acoes etf cripto btc carteira',
        icon: <TrendingUp className="w-4 h-4 text-emerald-500" />,
        run: () => onNavigateHub('investments'),
      },
      {
        id: 'hub-agenda',
        group: 'Áreas Principais',
        label: 'Ir para Agenda & Avaliações (Uni)',
        hint: 'Calendário, consultas, frequências e exames',
        searchTokens: 'agenda calendario consultas exames frequencias uni faculdade',
        icon: <CalendarDays className="w-4 h-4 text-[#0071E3]" />,
        run: () => onNavigateHub('agenda'),
      },
      {
        id: 'hub-routine',
        group: 'Áreas Principais',
        label: 'Ir para Rotina (Tarefas & Hábitos)',
        hint: 'Checklist Hoje/Semana e Streaks',
        searchTokens: 'rotina tarefas checklist hoje semana habitos streaks',
        icon: <CheckSquare className="w-4 h-4 text-emerald-600" />,
        run: () => onNavigateHub('routine'),
      },
      {
        id: 'hub-wellness',
        group: 'Áreas Principais',
        label: 'Ir para Saúde, Medicação & Notas',
        hint: 'Dossier médico, notas rápidas e links úteis',
        searchTokens: 'saude medicacao remedios notas links uteis moodle',
        icon: <HeartPulse className="w-4 h-4 text-pink-600" />,
        run: () => onNavigateHub('wellness'),
      },
      {
        id: 'nav-overview',
        group: 'Finanças',
        label: 'Ir para Finanças · Início',
        searchTokens: 'financas inicio dia a dia dashboard resumo cartoes carteira',
        icon: <LayoutGrid className="w-4 h-4 text-[#6E6E73]" />,
        run: () => {
          onNavigateHub('finance');
          onNavigateTab('overview');
        },
      },
      {
        id: 'nav-activity',
        group: 'Finanças',
        label: 'Ir para Extrato & Dias a 0 €',
        searchTokens: 'extrato heatmap dias 0 zero movimentos',
        icon: <CalendarDays className="w-4 h-4 text-[#6E6E73]" />,
        run: () => {
          onNavigateHub('finance');
          onNavigateTab('activity');
        },
      },
      {
        id: 'nav-analytics',
        group: 'Finanças',
        label: 'Ir para Onde Gasto (Gráfico & Limites)',
        searchTokens: 'onde gasto analise grafico distribuicao limites',
        icon: <PieChart className="w-4 h-4 text-[#6E6E73]" />,
        run: () => {
          onNavigateHub('finance');
          onNavigateTab('analytics');
        },
      },
      {
        id: 'nav-savings',
        group: 'Finanças',
        label: 'Ir para Mealheiros & Metas',
        searchTokens: 'mealheiros poupanca metas objetivos',
        icon: <PiggyBank className="w-4 h-4 text-[#6E6E73]" />,
        run: () => {
          onNavigateHub('finance');
          onNavigateTab('savings');
        },
      },
      {
        id: 'nav-splits',
        group: 'Finanças',
        label: 'Ir para Acertos & MB WAY',
        searchTokens: 'acertos mbway devem dividas amigos emprestimos',
        icon: <HandCoins className="w-4 h-4 text-[#6E6E73]" />,
        run: () => {
          onNavigateHub('finance');
          onNavigateTab('splits');
        },
      }
    );

    // Notas & Links Úteis pesquisáveis diretamente via Ctrl+K
    for (const note of notes) {
      list.push({
        id: `note-${note.id}`,
        group: note.kind === 'link' ? 'Links Úteis' : 'Notas Rápidas',
        label: note.title,
        hint: note.kind === 'link' ? note.url : note.tag || 'Abrir em Notas',
        searchTokens: `${note.title} ${note.content} ${note.tag} ${note.url}`,
        icon:
          note.kind === 'link' ? (
            <ExternalLink className="w-4 h-4 text-indigo-600" />
          ) : (
            <StickyNote className="w-4 h-4 text-[#0071E3]" />
          ),
        run: () => {
          const safeUrl = note.kind === 'link' ? getSafeExternalUrl(note.url) : null;
          if (safeUrl) {
            window.open(safeUrl, '_blank', 'noopener,noreferrer');
          } else {
            onNavigateHub('wellness');
          }
        },
      });
    }

    // Próximos eventos da Agenda
    for (const ev of calendarEvents.filter((e) => !e.completed).slice(0, 15)) {
      list.push({
        id: `ev-${ev.id}`,
        group: 'Agenda',
        label: ev.title,
        hint: `${formatDateShortPt(ev.date)}${ev.time ? ` · ${ev.time}` : ''}${
          ev.course ? ` · ${ev.course}` : ''
        }`,
        searchTokens: `${ev.title} ${ev.course} ${ev.location} ${ev.notes}`,
        icon: <CalendarDays className="w-4 h-4" style={{ color: ev.color }} />,
        run: () => onNavigateHub('agenda'),
      });
    }

    // Tarefas abertas
    for (const t of tasks.filter((x) => !x.completed).slice(0, 15)) {
      list.push({
        id: `task-${t.id}`,
        group: 'Tarefas',
        label: t.title,
        hint: t.tag || 'Abrir em Rotina',
        searchTokens: `${t.title} ${t.tag} ${t.notes}`,
        icon: <CheckSquare className="w-4 h-4 text-emerald-600" />,
        run: () => onNavigateHub('routine'),
      });
    }

    // Contas ativas
    const catMap = new Map(categories.map((c) => [c.id, c]));
    for (const bill of bills.filter((b) => b.isActive)) {
      const cat = catMap.get(bill.categoryId);
      list.push({
        id: `bill-${bill.id}`,
        group: 'Contas',
        label: bill.name,
        hint: `${formatEuro(bill.amount)} · dia ${bill.dueDay}`,
        searchTokens: `${bill.name} ${cat?.name ?? ''} ${bill.notes}`,
        icon: (
          <BrandAvatar
            billName={bill.name}
            categoryIcon={cat?.icon}
            categoryColor={cat?.color}
            size="sm"
          />
        ),
        run: () => onEditBill(bill),
      });
    }

    return list;
  }, [
    household,
    selectedMonth,
    categories,
    bills,
    payments,
    quickTemplates,
    quickExpenses,
    savingsGoals,
    incomes,
    splits,
    bankAccounts,
    calendarEvents,
    tasks,
    healthEntries,
    habits,
    notes,
    documents,
    shoppingItems,
    investments,
    privacyMode,
    togglePrivacyMode,
    repo,
    showToast,
    onNavigateHub,
    onNavigateTab,
    onOpenNewBill,
    onEditBill,
    onOpenCanIBuy,
    onOpenQuickAmount,
    onOpenAnnual,
    onOpenIrs,
    onOpenIncomes,
  ]);

  const filtered = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return commands.slice(0, 12);
    return commands.filter(
      (c) => norm(c.label).includes(q) || norm(c.searchTokens).includes(q)
    );
  }, [commands, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open || typeof document === 'undefined') return null;

  const executeItem = (item: CommandItem) => {
    onClose();
    void item.run();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) =>
        filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
      );
      return;
    }
    if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      executeItem(filtered[activeIndex]);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[65] bg-black/45 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-lg rounded-[26px] surface-elevated shadow-2xl overflow-hidden animate-slide-up"
      >
        {/* Barra de pesquisa */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-black/[0.06]">
          <Search className="w-4 h-4 text-[#0071E3] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisa contas, regista IQOS/Gasolina ou abre uma ação..."
            className="flex-1 bg-transparent text-[15px] text-[#1D1D1F] placeholder-[#86868B] focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex text-[11px] font-semibold text-[#86868B] px-1.5 py-0.5 rounded-md bg-[#F5F5F7] border border-black/[0.06]">
            ESC
          </kbd>
        </div>

        {/* Resultados */}
        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <p className="text-center text-[13.5px] text-[#86868B] py-8">
              Nenhum resultado para "{query}".
            </p>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => executeItem(item)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left transition-colors cursor-pointer ${
                    selected ? 'bg-[#0071E3]/10' : 'hover:bg-[#F5F5F7]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[#F5F5F7] flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[#1D1D1F] truncate">
                        {item.label}
                      </p>
                      <p className="text-[11.5px] text-[#86868B] truncate">
                        {item.group}
                        {item.hint ? ` · ${item.hint}` : ''}
                      </p>
                    </div>
                  </div>
                  {selected && (
                    <span className="text-[11px] font-semibold text-[#0071E3] shrink-0">
                      ↵ Abrir
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
