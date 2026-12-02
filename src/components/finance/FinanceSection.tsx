import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  HandCoins,
  LayoutGrid,
  PieChart,
  PiggyBank,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { downloadMonthCalendarReminders } from '../../lib/calendarIcs';
import { exportMonthToCsv } from '../../lib/exportCsv';
import { openMonthlyPdfReport } from '../../lib/exportPdfReport';
import {
  buildWhatsAppMonthSummary,
  shareOrCopyWhatsAppSummary,
} from '../../lib/whatsappSummary';
import type {
  HubSection,
  MonthlyBillItem,
  ReserveBreakdownItem,
  StatusFilter,
} from '../../types';
import { UnifiedActivitySection } from '../activity/UnifiedActivitySection';
import { BillList } from '../bills/BillList';
import { DashboardBentoInsights } from '../dashboard/DashboardBentoInsights';
import { DashboardGreeting } from '../dashboard/DashboardGreeting';
import { FilterBar, type BillSortOption } from '../dashboard/FilterBar';
import type { AppTab } from '../dashboard/MobileBottomNav';
import { MonthSelector } from '../dashboard/MonthSelector';
import { SpendingBreakdownCard } from '../dashboard/SpendingBreakdownCard';
import { SummaryCards } from '../dashboard/SummaryCards';
import { TodayBriefingCard } from '../dashboard/TodayBriefingCard';
import { QuickExpensesSection } from '../quick/QuickExpensesSection';
import { SavingsGoalsSection } from '../savings/SavingsGoalsSection';
import { SplitsSection } from '../splits/SplitsSection';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { BankCardsSection } from '../wallet/BankCardsSection';
import { CashflowForecastCard } from './CashflowForecastCard';
import { SubscriptionsRadarCard } from './SubscriptionsRadarCard';
import { TrendsAndAnomaliesCard } from './TrendsAndAnomaliesCard';

interface FinanceSectionProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  onNavigateHub: (section: HubSection) => void;
  monthlyItems: MonthlyBillItem[];
  prevMonthItems: MonthlyBillItem[];
  reserve: {
    monthlyTotal: number;
    annualTotal: number;
    breakdown: ReserveBreakdownItem[];
  };
  openSplitsCount: number;
  onOpenNewBill: () => void;
  onEditBill: (item: MonthlyBillItem) => void;
  onRequestVariablePay: (item: MonthlyBillItem) => void;
  onPreviewReceipt: (billId: string) => void;
  onOpenHistory: (item: MonthlyBillItem) => void;
  onOpenReceiveMoney: (accountId?: string | null) => void;
  onOpenAnnual: () => void;
  onOpenIrs: () => void;
  onOpenWrapped: () => void;
}

export function FinanceSection({
  activeTab,
  onChangeTab,
  onNavigateHub,
  monthlyItems,
  prevMonthItems,
  reserve,
  openSplitsCount,
  onOpenNewBill,
  onEditBill,
  onRequestVariablePay,
  onPreviewReceipt,
  onOpenHistory,
  onOpenReceiveMoney,
  onOpenAnnual,
  onOpenIrs,
  onOpenWrapped,
}: FinanceSectionProps) {
  const {
    user,
    household,
    categories,
    bills,
    payments,
    prevMonthKey,
    quickTemplates,
    quickExpenses,
    prevQuickExpenses,
    savingsGoals,
    monthIncomes,
    bankAccounts,
    selectedMonth,
    setSelectedMonth,
    lang,
    tx,
    showToast,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<BillSortOption>('due');

  const subTabTrackRef = useRef<HTMLDivElement>(null);
  const subTabBtnRefs = useRef<Partial<Record<AppTab, HTMLButtonElement | null>>>({});
  const [subPill, setSubPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const update = () => {
      const btn = subTabBtnRefs.current[activeTab];
      if (!btn) return;
      setSubPill({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true });
    };
    update();
    const ro = new ResizeObserver(update);
    if (subTabTrackRef.current) ro.observe(subTabTrackRef.current);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [activeTab, savingsGoals.length, openSplitsCount, lang]);

  useEffect(() => {
    if (categoryFilter && !categories.some((c) => c.id === categoryFilter)) {
      setCategoryFilter(null);
    }
  }, [categories, categoryFilter]);

  const counts = useMemo(() => {
    const paid = monthlyItems.filter((i) => i.isPaid).length;
    return {
      all: monthlyItems.length,
      pending: monthlyItems.length - paid,
      paid,
    };
  }, [monthlyItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const filtered = monthlyItems.filter((item) => {
      if (statusFilter === 'paid' && !item.isPaid) return false;
      if (statusFilter === 'pending' && item.isPaid) return false;
      if (categoryFilter && item.bill.categoryId !== categoryFilter) return false;
      if (q) {
        const haystack = [
          item.bill.name,
          item.category?.name ?? '',
          item.bill.notes ?? '',
          item.bill.paymentReference ?? '',
          item.payment?.notes ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'amount') {
      return [...filtered].sort((a, b) => b.effectiveAmount - a.effectiveAmount);
    }
    if (sortBy === 'name') {
      return [...filtered].sort((a, b) => a.bill.name.localeCompare(b.bill.name, 'pt-PT'));
    }
    return filtered;
  }, [monthlyItems, statusFilter, categoryFilter, searchQuery, sortBy]);

  if (!user || !household) return null;

  const handleExportPdf = () => {
    const ok = openMonthlyPdfReport({
      monthKey: selectedMonth,
      userName: user.displayName,
      spaceName: household.name,
      bankAccounts,
      incomes: monthIncomes,
      items: monthlyItems,
      quickExpenses,
      categories,
    });
    if (!ok) {
      showToast('Permite popups no navegador para abrir o Relatório PDF.', 'error');
    }
  };

  const handleExportMonthCsv = () => {
    const count = exportMonthToCsv(selectedMonth, bills, payments, categories, quickExpenses);
    showToast(`CSV exportado (${count} ${count === 1 ? 'movimento' : 'movimentos'}).`);
  };

  const handleExportCalendar = () => {
    const targetBills = monthlyItems
      .filter((i) => !i.isPaid && i.bill.isActive)
      .map((i) => i.bill);
    const listToExport =
      targetBills.length > 0
        ? targetBills
        : monthlyItems.filter((i) => i.bill.isActive).map((i) => i.bill);

    if (listToExport.length === 0) {
      showToast('Sem contas neste mês para adicionar ao calendário.', 'info');
      return;
    }

    const count = downloadMonthCalendarReminders(listToExport, selectedMonth);
    showToast(`Calendário (.ics) criado com ${count} ${count === 1 ? 'lembrete' : 'lembretes'}!`);
  };

  const handleShareWhatsApp = async () => {
    try {
      const monthIncomesSum = monthIncomes.reduce((s, i) => s + i.amount, 0);
      const effectiveBudget =
        monthIncomesSum > 0 ? monthIncomesSum : household.monthlyBudget ?? null;
      const summary = buildWhatsAppMonthSummary(
        user.displayName,
        selectedMonth,
        monthlyItems,
        reserve.monthlyTotal,
        quickExpenses,
        effectiveBudget
      );
      const outcome = await shareOrCopyWhatsAppSummary(summary);
      if (outcome === 'copied') {
        showToast('Resumo copiado — pronto a colar!');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      showToast('Não foi possível partilhar o resumo.', 'error');
    }
  };

  return (
    <>
      {/* Saudação inteligente + Sub-separadores de Finanças */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <DashboardGreeting
          userName={user.displayName}
          selectedMonth={selectedMonth}
          items={monthlyItems}
          quickExpenses={quickExpenses}
        />

        <div
          ref={subTabTrackRef}
          role="tablist"
          data-no-swipe="true"
          aria-label={tx('Finance subsections', 'Subsecções de Finanças')}
          className="relative inline-flex surface-pill-bar p-1 rounded-2xl shrink-0 overflow-x-auto no-scrollbar max-w-full"
        >
          {subPill.ready && (
            <span
              aria-hidden="true"
              className="sliding-pill-indicator surface-pill-active absolute top-1 bottom-1 left-0 rounded-xl pointer-events-none"
              style={{
                transform: `translate3d(${subPill.left}px, 0, 0)`,
                width: `${subPill.width}px`,
              }}
            />
          )}
          {(
            [
              { id: 'overview', label: tx('Overview', 'Início'), Icon: LayoutGrid },
              { id: 'activity', label: tx('Activity', 'Extrato'), Icon: CalendarDays },
              { id: 'analytics', label: tx('Analytics', 'Onde Gasto'), Icon: PieChart },
              {
                id: 'savings',
                label: tx('Goals', 'Mealheiros'),
                Icon: PiggyBank,
                badge: savingsGoals.length,
              },
              { id: 'splits', label: tx('Splits', 'Acertos'), Icon: HandCoins, badge: openSplitsCount },
            ] as Array<{
              id: AppTab;
              label: string;
              Icon: typeof LayoutGrid;
              badge?: number;
            }>
          ).map(({ id, label, Icon, badge }) => (
            <button
              key={id}
              ref={(el) => {
                subTabBtnRefs.current[id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => onChangeTab(id)}
              className={`relative z-10 px-3 py-2 rounded-xl text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'text-[#1D1D1F] font-semibold'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {badge !== undefined && badge > 0 && (
                <span className="text-[10.5px] px-1.5 py-0.2 rounded-full bg-black/[0.08] dark:bg-white/[0.1] tabular-nums">
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Briefing "O Meu Dia" (Resumo unificado de todas as áreas) */}
      {activeTab === 'overview' && (
        <TodayBriefingCard monthlyItems={monthlyItems} onNavigateHub={onNavigateHub} />
      )}

      {/* Seletor de Mês/Ano + Vista Anual + IRS + Resumo + Calendário + CSV */}
      <MonthSelector
        monthKey={selectedMonth}
        onChange={setSelectedMonth}
        onOpenAnnual={onOpenAnnual}
        onOpenIrs={onOpenIrs}
        onOpenWrapped={onOpenWrapped}
        onExportPdf={handleExportPdf}
        onExportMonthCsv={handleExportMonthCsv}
        onExportCalendar={handleExportCalendar}
        onShareWhatsApp={handleShareWhatsApp}
      />

      {/* TAB 1: INÍCIO */}
      {activeTab === 'overview' && (
        <div className="space-y-5 sm:space-y-6 animate-subtab stagger-children">
          <BankCardsSection onOpenReceiveMoney={(accId) => onOpenReceiveMoney(accId ?? null)} />

          <SummaryCards
            items={monthlyItems}
            quickExpenses={quickExpenses}
            prevMonthItems={prevMonthItems}
            prevQuickExpenses={prevQuickExpenses}
            selectedMonth={selectedMonth}
            prevMonthKey={prevMonthKey}
            reserveMonthly={reserve.monthlyTotal}
            reserveAnnual={reserve.annualTotal}
            reserveBreakdown={reserve.breakdown}
          />

          <DashboardBentoInsights
            items={monthlyItems}
            quickExpenses={quickExpenses}
            categories={categories}
            savingsGoals={savingsGoals}
            monthKey={selectedMonth}
            onRequestVariablePay={onRequestVariablePay}
            onJumpToAnalytics={() => onChangeTab('analytics')}
            onJumpToSavings={() => onChangeTab('savings')}
          />

          <QuickExpensesSection />

          <section className="space-y-4 pt-1">
            <FilterBar
              statusFilter={statusFilter}
              onStatusChange={setStatusFilter}
              categoryFilter={categoryFilter}
              onCategoryChange={setCategoryFilter}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              sortBy={sortBy}
              onSortChange={setSortBy}
              categories={categories}
              allMonthItems={monthlyItems}
              counts={counts}
            />

            <BillList
              items={filteredItems}
              monthKey={selectedMonth}
              statusFilter={statusFilter}
              hasAnyInMonth={monthlyItems.length > 0}
              onEdit={onEditBill}
              onRequestVariablePay={onRequestVariablePay}
              onPreviewReceipt={(item) => onPreviewReceipt(item.bill.id)}
              onOpenHistory={onOpenHistory}
              onOpenNewBill={onOpenNewBill}
              onResetFilters={() => {
                setStatusFilter('all');
                setCategoryFilter(null);
                setSearchQuery('');
              }}
            />
          </section>
        </div>
      )}

      {/* TAB 2: EXTRATO */}
      {activeTab === 'activity' && (
        <ErrorBoundary resetKey={`${activeTab}-${selectedMonth}`} scopeLabel="Extrato">
          <div className="animate-subtab">
            <UnifiedActivitySection
              items={monthlyItems}
              quickExpenses={quickExpenses}
              monthIncomes={monthIncomes}
              selectedMonth={selectedMonth}
              onEditBill={onEditBill}
            />
          </div>
        </ErrorBoundary>
      )}

      {/* TAB 3: ONDE GASTO MAIS (Distribuição + Orçamentos + Previsão + Tendências 6m + Subscrições) */}
      {activeTab === 'analytics' && (
        <ErrorBoundary resetKey={`${activeTab}-${selectedMonth}`} scopeLabel="Onde Gasto">
          <div className="animate-subtab space-y-4">
            <CashflowForecastCard items={monthlyItems} selectedMonth={selectedMonth} />
            <SpendingBreakdownCard
              items={monthlyItems}
              quickExpenses={quickExpenses}
              quickTemplates={quickTemplates}
              categories={categories}
            />
            <TrendsAndAnomaliesCard
              items={monthlyItems}
              quickExpenses={quickExpenses}
              selectedMonth={selectedMonth}
            />
            <SubscriptionsRadarCard items={monthlyItems} categories={categories} />
          </div>
        </ErrorBoundary>
      )}

      {/* TAB 4: MEALHEIROS */}
      {activeTab === 'savings' && (
        <ErrorBoundary resetKey={activeTab} scopeLabel="Mealheiros">
          <div className="animate-subtab">
            <SavingsGoalsSection />
          </div>
        </ErrorBoundary>
      )}

      {/* TAB 5: ACERTOS & MB WAY */}
      {activeTab === 'splits' && (
        <ErrorBoundary resetKey={activeTab} scopeLabel="Acertos">
          <div className="animate-subtab">
            <SplitsSection />
          </div>
        </ErrorBoundary>
      )}
    </>
  );
}
