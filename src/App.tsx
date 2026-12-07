import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { AgendaSection } from './components/agenda/AgendaSection';
import { AuthScreen } from './components/auth/AuthScreen';
import { HouseholdSetup } from './components/auth/HouseholdSetup';
import { ResetPasswordScreen } from './components/auth/ResetPasswordScreen';
import { BillFormModal } from './components/bills/BillFormModal';
import { BillHistoryModal } from './components/bills/BillHistoryModal';
import { PayConfirmModal } from './components/bills/PayConfirmModal';
import { CategoriesModal } from './components/categories/CategoriesModal';
import { AnnualOverviewModal } from './components/dashboard/AnnualOverviewModal';
import { CanIBuyModal } from './components/dashboard/CanIBuyModal';
import { CommandPaletteModal } from './components/dashboard/CommandPaletteModal';
import { Header } from './components/dashboard/Header';
import { IncomeManagerModal } from './components/dashboard/IncomeManagerModal';
import { IrsOrganizerModal } from './components/dashboard/IrsOrganizerModal';
import { MobileBottomNav, type AppTab } from './components/dashboard/MobileBottomNav';
import { MonthlyWrappedModal } from './components/dashboard/MonthlyWrappedModal';
import { FinanceSection } from './components/finance/FinanceSection';
import { InvestmentsSection } from './components/investments/InvestmentsSection';
import { QuickAmountModal } from './components/quick/QuickAmountModal';
import { AssignSharedReceiptModal } from './components/receipts/AssignSharedReceiptModal';
import { ReceiptPreviewModal } from './components/receipts/ReceiptPreviewModal';
import { RoutineSection } from './components/routine/RoutineSection';
import { AutoBackupManager } from './components/security/AutoBackupManager';
import { PinLockScreen } from './components/security/PinLockScreen';
import { SecurityModal } from './components/security/SecurityModal';
import { SiriOverlayHandler } from './components/security/SiriOverlayHandler';
import { SiriShortcutsModal } from './components/security/SiriShortcutsModal';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { OfflineBanner } from './components/ui/OfflineBanner';
import { ToastContainer } from './components/ui/Toast';
import { WellnessSection } from './components/wellness/WellnessSection';
import { AppProvider, useApp } from './context/AppContext';
import { PersonalHubProvider, useHub } from './context/PersonalHubContext';
import { buildMonthlyBillItems, calculateReserveFund } from './lib/billing';
import { daysUntilDateKey, todayDateKey } from './lib/dates';
import { AUTO_LOCK_IDLE_MS, hasPinConfigured } from './lib/pinLock';
import {
  applyThemePreference,
  getStoredTheme,
  nextThemePreference,
  setStoredTheme,
  type ThemePreference,
} from './lib/theme';
import type { Bill, HubSection, MonthlyBillItem, QuickTemplate, SpaceScope } from './types';

const SHARE_CACHE_NAME = 'radar-shared-receipt-v1';
const SHARE_CACHE_KEY = '/__radar_pending_shared_receipt__';

const HASH_TO_HUB: Record<string, HubSection> = {
  '#financas': 'finance',
  '#investimentos': 'investments',
  '#agenda': 'agenda',
  '#rotina': 'routine',
  '#saude': 'wellness',
};

const HUB_TO_HASH: Record<HubSection, string> = {
  finance: '#financas',
  investments: '#investimentos',
  agenda: '#agenda',
  routine: '#rotina',
  wellness: '#saude',
};

const HUB_SEQUENCE: HubSection[] = ['finance', 'investments', 'agenda', 'routine', 'wellness'];

const HUB_ORDER: Record<HubSection, number> = {
  finance: 0,
  investments: 1,
  agenda: 2,
  routine: 3,
  wellness: 4,
};

function readInitialHubSection(): HubSection {
  return HASH_TO_HUB[window.location.hash.toLowerCase()] ?? 'finance';
}

function DashboardShell() {
  const {
    isDemoMode,
    exitDemoMode,
    authLoading,
    user,
    household,
    householdLoading,
    categories,
    activeWriteScope,
    bills,
    payments,
    prevMonthKey,
    prevPayments,
    quickExpenses,
    splits,
    selectedMonth,
    setSelectedMonth,
    logout,
    showToast,
    tx,
    onboardingPreviewOpen,
  } = useApp();

  const { calendarEvents, tasks } = useHub();

  const [hubSection, setHubSectionState] = useState<HubSection>(readInitialHubSection);
  const prevHubRef = useRef<HubSection>(hubSection);
  const [hubAnimDir, setHubAnimDir] = useState<'right' | 'left'>('right');
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [resetOobCode, setResetOobCode] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'resetPassword' && params.get('oobCode')) {
      return params.get('oobCode');
    }
    return null;
  });

  // Persistir aba ativa no URL hash (#financas, #agenda, #rotina, #saude) + direção da animação
  const setHubSection = useCallback((next: HubSection) => {
    const prev = prevHubRef.current;
    if (prev !== next) {
      setHubAnimDir(HUB_ORDER[next] >= HUB_ORDER[prev] ? 'right' : 'left');
      prevHubRef.current = next;
    }
    setHubSectionState(next);
    const targetHash = HUB_TO_HASH[next];
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const mapped = HASH_TO_HUB[window.location.hash.toLowerCase()];
      if (mapped) {
        prevHubRef.current = mapped;
        setHubSectionState(mapped);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Modais globais
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [billEditTarget, setBillEditTarget] = useState<{ bill: Bill | null; scope: SpaceScope }>({
    bill: null,
    scope: { kind: 'shared' },
  });
  const [historyTarget, setHistoryTarget] = useState<{ bill: Bill; scope: SpaceScope } | null>(null);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [siriModalOpen, setSiriModalOpen] = useState(false);
  const [annualModalOpen, setAnnualModalOpen] = useState(false);
  const [irsModalOpen, setIrsModalOpen] = useState(false);
  const [wrappedModalOpen, setWrappedModalOpen] = useState(false);
  const [canIBuyOpen, setCanIBuyOpen] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [incomeDefaultAccountId, setIncomeDefaultAccountId] = useState<string | null>(null);
  const [incomeStartInCreate, setIncomeStartInCreate] = useState(false);
  const [quickAmountOpen, setQuickAmountOpen] = useState(false);
  const [quickAmountTemplate, setQuickAmountTemplate] = useState<QuickTemplate | null>(null);
  const [quickAmountPreset, setQuickAmountPreset] = useState<{
    name?: string;
    amount?: number | null;
    accountId?: string | null;
  } | null>(null);
  const [payModalItem, setPayModalItem] = useState<MonthlyBillItem | null>(null);
  const [previewBillId, setPreviewBillId] = useState<string | null>(null);
  const [sharedReceiptFile, setSharedReceiptFile] = useState<File | null>(null);

  // Gestão do Modo Escuro (Automático / Claro / Escuro)
  const [themePref, setThemePref] = useState<ThemePreference>(getStoredTheme);

  useEffect(() => {
    applyThemePreference(themePref);
    setStoredTheme(themePref);

    if (themePref !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyThemePreference('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [themePref]);

  // Atalhos globais PC: Ctrl+K (pesquisa) + teclas 1/2/3/4 (mudar de aba com animação)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === '1') setHubSection('finance');
      else if (e.key === '2') setHubSection('investments');
      else if (e.key === '3') setHubSection('agenda');
      else if (e.key === '4') setHubSection('routine');
      else if (e.key === '5') setHubSection('wellness');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setHubSection]);

  const handleCycleTheme = () => {
    const next = nextThemePreference(themePref);
    setThemePref(next);
    const label =
      next === 'dark' ? 'Modo Escuro' : next === 'light' ? 'Modo Claro' : 'Tema Automático';
    showToast(label, 'info');
  };

  // Comprovativos partilhados via Share Target PWA
  useEffect(() => {
    if (!household?.id || typeof caches === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('sharedReceipt') !== '1') return;

    let cancelled = false;
    (async () => {
      try {
        const cache = await caches.open(SHARE_CACHE_NAME);
        const cachedResp = await cache.match(SHARE_CACHE_KEY);
        if (cachedResp) {
          const blob = await cachedResp.blob();
          const rawName = cachedResp.headers.get('X-File-Name');
          const fileName = rawName ? decodeURIComponent(rawName) : 'comprovativo-partilhado';
          const contentType =
            cachedResp.headers.get('Content-Type') || blob.type || 'application/octet-stream';
          await cache.delete(SHARE_CACHE_KEY);
          if (!cancelled) {
            setSharedReceiptFile(new File([blob], fileName, { type: contentType }));
          }
        }
      } catch (err) {
        console.error('Erro ao ler comprovativo partilhado:', err);
      } finally {
        window.history.replaceState({}, '', window.location.pathname + window.location.hash);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [household?.id]);

  // Bloqueio rápido por PIN (4 dígitos)
  const [pinEnabled, setPinEnabled] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const hiddenAtRef = useRef<number | null>(null);
  const unlockedUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user?.uid) {
      setPinEnabled(false);
      setIsLocked(false);
      unlockedUidRef.current = null;
      return;
    }
    const configured = hasPinConfigured(user.uid);
    setPinEnabled(configured);
    if (configured && unlockedUidRef.current !== user.uid) {
      setIsLocked(true);
    }
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || !pinEnabled) return;
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenAtRef.current !== null) {
        const elapsed = Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (elapsed >= AUTO_LOCK_IDLE_MS) {
          setIsLocked(true);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [user?.uid, pinEnabled]);

  const monthlyItems = useMemo<MonthlyBillItem[]>(() => {
    return buildMonthlyBillItems(bills, payments, categories, selectedMonth).map((item) => ({
      ...item,
      scope: activeWriteScope,
      readOnly: false,
    }));
  }, [bills, payments, categories, selectedMonth, activeWriteScope]);

  const prevMonthItems = useMemo<MonthlyBillItem[]>(() => {
    return buildMonthlyBillItems(bills, prevPayments, categories, prevMonthKey);
  }, [bills, prevPayments, categories, prevMonthKey]);

  const reserve = useMemo(() => calculateReserveFund(bills, categories), [bills, categories]);

  const openSplitsCount = useMemo(
    () => splits.filter((s) => s.status === 'open').length,
    [splits]
  );

  const agendaBadgeCount = useMemo(() => {
    const today = todayDateKey();
    return calendarEvents.filter((ev) => {
      if (ev.completed) return false;
      const diff = daysUntilDateKey(ev.date, today);
      return diff >= 0 && diff <= 7;
    }).length;
  }, [calendarEvents]);

  const routineBadgeCount = useMemo(
    () => tasks.filter((t) => !t.completed && t.bucket === 'today').length,
    [tasks]
  );

  const monthTotalOutflow = useMemo(() => {
    const billsSum = monthlyItems.reduce((s, i) => s + i.effectiveAmount, 0);
    const quickSum = quickExpenses.reduce((s, e) => s + e.amount, 0);
    return billsSum + quickSum;
  }, [monthlyItems, quickExpenses]);

  const previewItem = useMemo(
    () => monthlyItems.find((i) => i.bill.id === previewBillId) ?? null,
    [monthlyItems, previewBillId]
  );

  if (resetOobCode) {
    return (
      <ResetPasswordScreen
        oobCode={resetOobCode}
        onDone={() => {
          setResetOobCode(null);
          window.history.replaceState({}, '', '/');
        }}
      />
    );
  }

  if (authLoading || (user && householdLoading)) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 text-[#6E6E73]">
        <Loader2 className="w-7 h-7 animate-spin text-[#0071E3]" />
        <p className="text-[14px] font-medium">
          {tx('Syncing Prism...', 'A sincronizar o Prism...')}
        </p>
      </div>
    );
  }

  if (!user) return <AuthScreen />;

  if (isLocked && pinEnabled) {
    return (
      <PinLockScreen
        uid={user.uid}
        userName={user.displayName}
        onUnlocked={() => {
          unlockedUidRef.current = user.uid;
          setJustUnlocked(true);
          setIsLocked(false);
          window.setTimeout(() => setJustUnlocked(false), 600);
        }}
        onForgotLogout={logout}
      />
    );
  }

  if (!household || onboardingPreviewOpen) return <HouseholdSetup />;

  const openNewBill = () => {
    setBillEditTarget({ bill: null, scope: activeWriteScope });
    setBillModalOpen(true);
  };

  const openEditBill = (item: MonthlyBillItem) => {
    setBillEditTarget({ bill: item.bill, scope: activeWriteScope });
    setBillModalOpen(true);
  };

  const openEditBillDirect = (bill: Bill) => {
    setBillEditTarget({ bill, scope: activeWriteScope });
    setBillModalOpen(true);
  };

  const openReceiveMoney = (accountId: string | null = null, startInCreate = true) => {
    setIncomeDefaultAccountId(accountId);
    setIncomeStartInCreate(startInCreate);
    setIncomeModalOpen(true);
  };

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [data-no-swipe], .overflow-x-auto')) return;
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
    };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const dt = Date.now() - start.time;
    if (dt > 550 || Math.abs(dx) < 68 || Math.abs(dx) < Math.abs(dy) * 1.6) return;

    const currentIdx = HUB_ORDER[hubSection];
    const nextIdx = dx < 0 ? currentIdx + 1 : currentIdx - 1;
    if (nextIdx >= 0 && nextIdx < HUB_SEQUENCE.length) {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(10);
        } catch {
          // ignore unsupported haptics
        }
      }
      setHubSection(HUB_SEQUENCE[nextIdx]);
    }
  };

  return (
    <div
      className={`min-h-dvh pb-[calc(env(safe-area-inset-bottom)+148px)] md:pb-12 ${
        justUnlocked ? 'animate-dashboard-reveal' : ''
      }`}
    >
      {!isDemoMode && <AutoBackupManager />}
      {isDemoMode && !window.location.search.includes('clean=1') && (
        <div className="bg-[#0071E3]/15 border-b border-[#0071E3]/25 px-4 py-1.5 text-center text-[12px] text-[#0071E3] dark:text-sky-300 flex items-center justify-center gap-3 flex-wrap">
          <span className="font-medium">
            {tx(
              'Demo Mode active — 100% fictional data kept in memory only',
              'Modo Demonstração ativo — dados 100% fictícios guardados apenas em memória'
            )}
          </span>
          <button
            type="button"
            onClick={exitDemoMode}
            className="underline font-semibold hover:opacity-80 cursor-pointer"
          >
            {tx('Exit Demo', 'Sair da Demo')}
          </button>
        </div>
      )}
      <SiriOverlayHandler
        monthlyItems={monthlyItems}
        onOpenPrefilledQuick={(preset) => {
          setQuickAmountTemplate(null);
          setQuickAmountPreset(preset);
          setQuickAmountOpen(true);
        }}
      />
      <OfflineBanner />
      <Header
        hubSection={hubSection}
        onChangeHub={setHubSection}
        agendaBadgeCount={agendaBadgeCount}
        routineBadgeCount={routineBadgeCount}
        pinEnabled={pinEnabled}
        themePref={themePref}
        onCycleTheme={handleCycleTheme}
        onLockNow={() => setIsLocked(true)}
        onOpenNewBill={openNewBill}
        onOpenReceiveMoney={() => openReceiveMoney(null, true)}
        onOpenCategories={() => setCategoriesModalOpen(true)}
        onOpenSecurity={() => setSecurityModalOpen(true)}
        onOpenSiriShortcuts={() => setSiriModalOpen(true)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenCanIBuy={() => setCanIBuyOpen(true)}
        onOpenWrapped={() => setWrappedModalOpen(true)}
      />

      <main
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7"
      >
        <div
          key={hubSection}
          className={`space-y-5 sm:space-y-6 ${
            hubAnimDir === 'right' ? 'animate-tab-right' : 'animate-tab-left'
          }`}
        >
          {hubSection === 'finance' && (
            <FinanceSection
              activeTab={activeTab}
              onChangeTab={setActiveTab}
              onNavigateHub={setHubSection}
              monthlyItems={monthlyItems}
              prevMonthItems={prevMonthItems}
              reserve={reserve}
              openSplitsCount={openSplitsCount}
              onOpenNewBill={openNewBill}
              onEditBill={openEditBill}
              onRequestVariablePay={setPayModalItem}
              onPreviewReceipt={setPreviewBillId}
              onOpenHistory={(item) => setHistoryTarget({ bill: item.bill, scope: activeWriteScope })}
              onOpenReceiveMoney={(accId) => openReceiveMoney(accId ?? null, true)}
              onOpenAnnual={() => setAnnualModalOpen(true)}
              onOpenIrs={() => setIrsModalOpen(true)}
              onOpenWrapped={() => setWrappedModalOpen(true)}
            />
          )}

          {hubSection === 'investments' && (
            <ErrorBoundary resetKey={hubSection} scopeLabel="Investimentos">
              <InvestmentsSection />
            </ErrorBoundary>
          )}

          {hubSection === 'agenda' && (
            <ErrorBoundary resetKey={hubSection} scopeLabel="Agenda">
              <AgendaSection />
            </ErrorBoundary>
          )}

          {hubSection === 'routine' && (
            <ErrorBoundary resetKey={hubSection} scopeLabel="Rotina">
              <RoutineSection />
            </ErrorBoundary>
          )}

          {hubSection === 'wellness' && (
            <ErrorBoundary resetKey={hubSection} scopeLabel="Saúde & Notas">
              <WellnessSection />
            </ErrorBoundary>
          )}
        </div>
      </main>

      {/* Botão flutuante mobile para Nova Despesa (alinhado acima do Liquid Glass Dock + safe-area iOS) */}
      {hubSection === 'finance' && activeTab === 'overview' && (
        <button
          type="button"
          onClick={openNewBill}
          aria-label={tx('Add new expense', 'Adicionar nova despesa')}
          className="sm:hidden fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+88px)] z-[45] h-11 px-4 rounded-full bg-gradient-to-b from-[#0A84FF] to-[#0066E0] text-white font-semibold text-[13.5px] btn-shimmer shadow-[0_10px_28px_-6px_rgba(0,113,227,0.65)] inline-flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>{tx('New Expense', 'Nova Despesa')}</span>
        </button>
      )}

      {/* Barra de Navegação Inferior iOS Nativa (4 Áreas Principais) */}
      <MobileBottomNav
        hubSection={hubSection}
        onChangeHub={setHubSection}
        agendaBadgeCount={agendaBadgeCount}
        routineBadgeCount={routineBadgeCount}
      />

      {/* Modais Globais */}
      <CommandPaletteModal
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigateHub={setHubSection}
        onNavigateTab={setActiveTab}
        onOpenNewBill={openNewBill}
        onEditBill={openEditBillDirect}
        onOpenCanIBuy={() => setCanIBuyOpen(true)}
        onOpenQuickAmount={(tpl) => {
          setQuickAmountTemplate(tpl);
          setQuickAmountOpen(true);
        }}
        onOpenAnnual={() => setAnnualModalOpen(true)}
        onOpenIrs={() => setIrsModalOpen(true)}
        onOpenIncomes={() => openReceiveMoney(null, false)}
      />

      {canIBuyOpen && (
        <CanIBuyModal
          open={canIBuyOpen}
          onClose={() => setCanIBuyOpen(false)}
          monthTotalOutflow={monthTotalOutflow}
          reserveMonthly={reserve.monthlyTotal}
          onJumpToSavings={() => {
            setHubSection('finance');
            setActiveTab('savings');
          }}
        />
      )}

      <IncomeManagerModal
        open={incomeModalOpen}
        onClose={() => setIncomeModalOpen(false)}
        defaultAccountId={incomeDefaultAccountId}
        startInCreateMode={incomeStartInCreate}
      />

      <QuickAmountModal
        open={quickAmountOpen}
        template={quickAmountTemplate}
        initialPreset={quickAmountPreset}
        onClose={() => {
          setQuickAmountOpen(false);
          setQuickAmountPreset(null);
        }}
      />

      <SiriShortcutsModal open={siriModalOpen} onClose={() => setSiriModalOpen(false)} />

      <BillFormModal
        open={billModalOpen}
        onClose={() => setBillModalOpen(false)}
        billToEdit={billEditTarget.bill}
        scope={billEditTarget.scope}
        onOpenHistory={(bill, scope) => setHistoryTarget({ bill, scope })}
      />

      <BillHistoryModal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        bill={historyTarget?.bill ?? null}
        scope={historyTarget?.scope ?? activeWriteScope}
      />

      <CategoriesModal
        open={categoriesModalOpen}
        onClose={() => setCategoriesModalOpen(false)}
      />

      {annualModalOpen && (
        <AnnualOverviewModal
          open={annualModalOpen}
          onClose={() => setAnnualModalOpen(false)}
          onJumpToMonth={(mk) => {
            setSelectedMonth(mk);
            setHubSection('finance');
            setActiveTab('overview');
          }}
        />
      )}

      {irsModalOpen && (
        <IrsOrganizerModal open={irsModalOpen} onClose={() => setIrsModalOpen(false)} />
      )}

      {wrappedModalOpen && (
        <MonthlyWrappedModal
          open={wrappedModalOpen}
          onClose={() => setWrappedModalOpen(false)}
          monthlyItems={monthlyItems}
          prevMonthItems={prevMonthItems}
        />
      )}

      {securityModalOpen && (
        <SecurityModal
          open={securityModalOpen}
          onClose={() => setSecurityModalOpen(false)}
          onLockNow={() => setIsLocked(true)}
          onPinStateChanged={() => {
            const configured = hasPinConfigured(user.uid);
            setPinEnabled(configured);
            if (configured) {
              unlockedUidRef.current = user.uid;
            }
          }}
        />
      )}

      <PayConfirmModal
        item={payModalItem}
        monthKey={selectedMonth}
        onClose={() => setPayModalItem(null)}
      />

      <ReceiptPreviewModal
        open={Boolean(previewItem?.payment?.receipt)}
        onClose={() => setPreviewBillId(null)}
        bill={previewItem?.bill ?? null}
        payment={previewItem?.payment ?? null}
        scope={activeWriteScope}
      />

      <AssignSharedReceiptModal
        file={sharedReceiptFile}
        items={monthlyItems}
        monthKey={selectedMonth}
        onClose={() => setSharedReceiptFile(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary fullScreen>
      <AppProvider>
        <PersonalHubProvider>
          <DashboardShell />
          <ToastContainer />
        </PersonalHubProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}
