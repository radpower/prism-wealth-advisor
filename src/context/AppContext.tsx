import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { clearAllVaultPassphrases } from '../lib/crypto';
import { auth, clearLocalFirestoreCache, isFirebaseConfigured } from '../lib/firebase';
import { getCurrentMonthKey, shiftMonthKey } from '../lib/format';
import {
  applyLanguagePreference,
  LANG_STORAGE_KEY,
  readStoredLang,
  translate,
  type AppLang,
} from '../lib/i18n';
import { createDemoRepository, DEMO_USER } from '../services/demoRepo';
import { firebaseRepository } from '../services/firebaseRepo';
import type { DataRepository } from '../services/repository';
import type {
  AppUser,
  BankAccount,
  Bill,
  Category,
  Household,
  IncomeEntry,
  InvestmentHolding,
  Payment,
  QuickExpense,
  QuickTemplate,
  SavingsGoal,
  SpaceScope,
  SplitDebt,
  ToastAction,
  ToastMessage,
} from '../types';

const PRIVACY_STORAGE_KEY = 'radar_privacy_mode_v1';

interface AppContextValue {
  isFirebaseConfigured: boolean;
  isDemoMode: boolean;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  authLoading: boolean;
  user: AppUser | null;
  household: Household | null;
  householdLoading: boolean;
  categories: Category[];
  activeWriteScope: SpaceScope;
  bills: Bill[];
  payments: Payment[];
  prevMonthKey: string;
  prevPayments: Payment[];
  quickTemplates: QuickTemplate[];
  quickTemplatesLoaded: boolean;
  quickExpenses: QuickExpense[];
  prevQuickExpenses: QuickExpense[];
  savingsGoals: SavingsGoal[];
  incomes: IncomeEntry[];
  monthIncomes: IncomeEntry[];
  splits: SplitDebt[];
  bankAccounts: BankAccount[];
  bankAccountsLoaded: boolean;
  investments: InvestmentHolding[];
  selectedMonth: string;
  setSelectedMonth: (monthKey: string) => void;
  privacyMode: boolean;
  togglePrivacyMode: () => void;
  lang: AppLang;
  isPt: boolean;
  setLang: (next: AppLang) => void;
  tx: (en: string, pt: string) => string;
  repo: DataRepository;
  // Auth
  allowPublicSignup: boolean;
  loginWithFirebase: (email: string, password: string) => Promise<void>;
  signupWithFirebase: (displayName: string, email: string, password: string) => Promise<void>;
  updateUserDisplayName: (displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  // Preview do Wizard de Onboarding (útil para testar sem apagar dados)
  onboardingPreviewOpen: boolean;
  setOnboardingPreviewOpen: (open: boolean) => void;
  // Toasts
  toasts: ToastMessage[];
  showToast: (
    message: string,
    type?: ToastMessage['type'],
    action?: ToastAction
  ) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const PERSONAL_SCOPE: SpaceScope = { kind: 'shared' };

function readInitialPrivacy(): boolean {
  try {
    return localStorage.getItem(PRIVACY_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function readInitialDemoMode(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1') return true;
    if (import.meta.env.VITE_AUTO_DEMO === '1' && !isFirebaseConfigured) return true;
    return false;
  } catch {
    return false;
  }
}

const ALLOW_PUBLIC_SIGNUP = import.meta.env.VITE_ALLOW_SIGNUP === '1';

function readInitialOnboardingPreview(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('onboarding') === '1';
  } catch {
    return false;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isDemoMode, setIsDemoMode] = useState<boolean>(readInitialDemoMode);
  const [onboardingPreviewOpen, setOnboardingPreviewOpen] = useState<boolean>(
    readInitialOnboardingPreview
  );
  const demoRepoRef = useRef<DataRepository | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<AppUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(
    () => isFirebaseConfigured && !readInitialDemoMode()
  );

  const [household, setHousehold] = useState<Household | null>(null);
  const [householdLoading, setHouseholdLoading] = useState<boolean>(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [prevPayments, setPrevPayments] = useState<Payment[]>([]);
  const [quickTemplates, setQuickTemplates] = useState<QuickTemplate[]>([]);
  const [quickTemplatesLoaded, setQuickTemplatesLoaded] = useState<boolean>(false);
  const [quickExpenses, setQuickExpenses] = useState<QuickExpense[]>([]);
  const [prevQuickExpenses, setPrevQuickExpenses] = useState<QuickExpense[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [incomes, setIncomes] = useState<IncomeEntry[]>([]);
  const [splits, setSplits] = useState<SplitDebt[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [bankAccountsLoaded, setBankAccountsLoaded] = useState<boolean>(false);
  const [investments, setInvestments] = useState<InvestmentHolding[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);
  const [privacyMode, setPrivacyMode] = useState<boolean>(readInitialPrivacy);
  const [lang, setLangState] = useState<AppLang>(readStoredLang);

  const setLang = useCallback((next: AppLang) => {
    applyLanguagePreference(next);
    setLangState(next);
  }, []);

  useEffect(() => {
    applyLanguagePreference(lang);
  }, [lang]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LANG_STORAGE_KEY) {
        const next = readStoredLang();
        applyLanguagePreference(next);
        setLangState(next);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const tx = useCallback((en: string, pt: string) => translate(lang, en, pt), [lang]);

  const prevMonthKey = useMemo(() => shiftMonthKey(selectedMonth, -1), [selectedMonth]);

  useEffect(() => {
    document.documentElement.classList.toggle('privacy-mode', privacyMode);
    document.body?.classList.toggle('privacy-mode', privacyMode);
    if (privacyMode) {
      document.documentElement.setAttribute('data-privacy-mode', '1');
    } else {
      document.documentElement.removeAttribute('data-privacy-mode');
    }
    try {
      localStorage.setItem(PRIVACY_STORAGE_KEY, privacyMode ? '1' : '0');
    } catch {
      // ignore storage quota errors
    }
  }, [privacyMode]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PRIVACY_STORAGE_KEY) {
        setPrivacyMode(e.newValue === '1');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyMode((v) => !v);
  }, []);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  const clearToastTimer = useCallback((id: string) => {
    const existing = toastTimersRef.current.get(id);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      toastTimersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearToastTimer(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    },
    [clearToastTimer]
  );

  const showToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'success', action?: ToastAction) => {
      const MAX_VISIBLE_TOASTS = 3;
      const durationMs = action ? 5500 : 3600;
      let targetId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => {
        const matchIdx = prev.findIndex((t) => t.message === message && t.type === type);
        let next: ToastMessage[];

        if (matchIdx !== -1) {
          const existing = prev[matchIdx];
          targetId = existing.id;
          const updated: ToastMessage = {
            ...existing,
            action: action ?? existing.action,
            count: (existing.count ?? 1) + 1,
          };
          next = [...prev.slice(0, matchIdx), ...prev.slice(matchIdx + 1), updated];
        } else {
          next = [...prev, { id: targetId, message, type, action, count: 1 }];
        }

        if (next.length > MAX_VISIBLE_TOASTS) {
          const evicted = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          evicted.forEach((t) => clearToastTimer(t.id));
          next = next.slice(-MAX_VISIBLE_TOASTS);
        }

        clearToastTimer(targetId);
        const timerId = window.setTimeout(() => {
          toastTimersRef.current.delete(targetId);
          setToasts((curr) => curr.filter((t) => t.id !== targetId));
        }, durationMs);
        toastTimersRef.current.set(targetId, timerId);

        return next;
      });
    },
    [clearToastTimer]
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  // Ouvir estado de autenticação do Firebase
  useEffect(() => {
    if (isDemoMode) {
      setAuthLoading(false);
      return;
    }
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setFirebaseUser({
          uid: fbUser.uid,
          email: fbUser.email ?? '',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Utilizador',
        });
      } else {
        setFirebaseUser(null);
      }
      setAuthLoading(false);
    });
    return unsub;
  }, [isDemoMode]);

  const effectiveUser = isDemoMode ? DEMO_USER : firebaseUser;

  const activeUser = useMemo<AppUser | null>(() => {
    if (!effectiveUser) return null;
    const memberName = household?.members[effectiveUser.uid]?.displayName;
    return memberName ? { ...effectiveUser, displayName: memberName } : effectiveUser;
  }, [effectiveUser, household]);

  const repo = useMemo<DataRepository>(() => {
    if (isDemoMode) {
      if (!demoRepoRef.current) {
        demoRepoRef.current = createDemoRepository();
      }
      return demoRepoRef.current;
    }
    return firebaseRepository;
  }, [isDemoMode]);

  // Subscrever espaço pessoal do utilizador
  useEffect(() => {
    if (!effectiveUser?.uid) {
      setHousehold(null);
      setHouseholdLoading(false);
      return;
    }

    setHouseholdLoading(true);
    const unsub = repo.subscribeUserHouseholds(
      effectiveUser,
      ({ active }) => {
        setHousehold(active);
        setHouseholdLoading(false);
      },
      (err) => {
        console.error('Erro ao carregar espaço:', err);
        const code = (err as { code?: string })?.code ?? '';
        showToast(
          code
            ? `Erro ao sincronizar (${code}). Tenta atualizar a página.`
            : 'Acesso negado ou erro ao sincronizar os dados.',
          'error'
        );
        setHouseholdLoading(false);
      }
    );
    return unsub;
  }, [effectiveUser, repo, showToast]);

  // Subscrever coleções globais do utilizador
  useEffect(() => {
    if (!household?.id || !effectiveUser?.uid) {
      setCategories([]);
      setBills([]);
      setQuickTemplates([]);
      setQuickTemplatesLoaded(false);
      setSavingsGoals([]);
      setIncomes([]);
      setSplits([]);
      setBankAccounts([]);
      setBankAccountsLoaded(false);
      setInvestments([]);
      return;
    }

    const unsubCats = repo.subscribeCategories(
      household.id,
      setCategories,
      (err) => {
        console.error('Erro categorias:', err);
        showToast('Não foi possível sincronizar categorias.', 'error');
      }
    );

    const unsubBills = repo.subscribeBills(
      household.id,
      PERSONAL_SCOPE,
      setBills,
      (err) => {
        console.error('Erro contas:', err);
        showToast('Não foi possível sincronizar contas.', 'error');
      }
    );

    const unsubTemplates = repo.subscribeQuickTemplates(
      household.id,
      (list) => {
        setQuickTemplates(list);
        setQuickTemplatesLoaded(true);
      },
      (err) => {
        console.error('Erro atalhos rápidos:', err);
      }
    );

    const unsubGoals = repo.subscribeSavingsGoals(
      household.id,
      setSavingsGoals,
      (err) => {
        console.error('Erro mealheiros:', err);
      }
    );

    const unsubIncomes = repo.subscribeIncomes(
      household.id,
      setIncomes,
      (err) => {
        console.error('Erro entradas:', err);
      }
    );

    const unsubSplits = repo.subscribeSplits(
      household.id,
      setSplits,
      (err) => {
        console.error('Erro acertos:', err);
      }
    );

    const unsubBanks = repo.subscribeBankAccounts(
      household.id,
      (list) => {
        setBankAccounts(list);
        setBankAccountsLoaded(true);
      },
      (err) => {
        console.error('Erro cartões bancários:', err);
      }
    );

    const unsubInvestments = repo.subscribeInvestments(
      household.id,
      setInvestments,
      (err) => {
        console.error('Erro investimentos:', err);
      }
    );

    return () => {
      unsubCats();
      unsubBills();
      unsubTemplates();
      unsubGoals();
      unsubIncomes();
      unsubSplits();
      unsubBanks();
      unsubInvestments();
    };
  }, [household?.id, effectiveUser?.uid, repo, showToast]);

  // Subscrever mês selecionado + mês anterior (para comparações reais e curva de gastos)
  useEffect(() => {
    if (!household?.id || !effectiveUser?.uid) {
      setPayments([]);
      setPrevPayments([]);
      setQuickExpenses([]);
      setPrevQuickExpenses([]);
      return;
    }

    const unsubPay = repo.subscribeMonthPayments(
      household.id,
      PERSONAL_SCOPE,
      selectedMonth,
      setPayments,
      (err) => console.error('Erro pagamentos:', err)
    );

    const unsubQuick = repo.subscribeMonthQuickExpenses(
      household.id,
      selectedMonth,
      setQuickExpenses,
      (err) => console.error('Erro gastos rápidos:', err)
    );

    const unsubPrevPay = repo.subscribeMonthPayments(
      household.id,
      PERSONAL_SCOPE,
      prevMonthKey,
      setPrevPayments,
      () => {}
    );

    const unsubPrevQuick = repo.subscribeMonthQuickExpenses(
      household.id,
      prevMonthKey,
      setPrevQuickExpenses,
      () => {}
    );

    return () => {
      unsubPay();
      unsubQuick();
      unsubPrevPay();
      unsubPrevQuick();
    };
  }, [household?.id, effectiveUser?.uid, selectedMonth, prevMonthKey, repo]);

  const enterDemoMode = useCallback(() => {
    demoRepoRef.current = createDemoRepository();
    setIsDemoMode(true);
    setAuthLoading(false);
  }, []);

  const exitDemoMode = useCallback(() => {
    setIsDemoMode(false);
    demoRepoRef.current = null;
    setHousehold(null);
    setCategories([]);
    setBills([]);
    setPayments([]);
    setPrevPayments([]);
    setQuickTemplates([]);
    setQuickExpenses([]);
    setPrevQuickExpenses([]);
    setSavingsGoals([]);
    setIncomes([]);
    setSplits([]);
    setBankAccounts([]);
    setBankAccountsLoaded(false);
    setInvestments([]);
    if (window.location.search.includes('demo=1')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const monthIncomes = useMemo<IncomeEntry[]>(() => {
    return incomes.filter((inc) => {
      if (!inc.isRecurring) {
        return inc.monthKey === selectedMonth;
      }
      if (selectedMonth < inc.monthKey) return false;
      if (inc.endMonth && selectedMonth > inc.endMonth) return false;
      return true;
    });
  }, [incomes, selectedMonth]);

  const loginWithFirebase = useCallback(async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase não está configurado neste ambiente.');
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signupWithFirebase = useCallback(
    async (displayName: string, email: string, password: string) => {
      if (!ALLOW_PUBLIC_SIGNUP) {
        throw new Error('Account signup is disabled in this environment.');
      }
      if (!auth) throw new Error('Firebase não está configurado neste ambiente.');
      const cleanName = displayName.trim();
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        setFirebaseUser({
          uid: cred.user.uid,
          email: cred.user.email ?? email.trim(),
          displayName: cleanName,
        });
      }
    },
    []
  );

  const updateUserDisplayName = useCallback(
    async (displayName: string) => {
      const clean = displayName.trim();
      if (!clean || !effectiveUser) return;
      if (!isDemoMode && auth?.currentUser) {
        await updateProfile(auth.currentUser, { displayName: clean }).catch(() => {});
        setFirebaseUser((prev) => (prev ? { ...prev, displayName: clean } : prev));
      }
      if (household) {
        await repo.updateHousehold(household.id, {
          memberDisplayName: { uid: effectiveUser.uid, displayName: clean },
        });
      }
    },
    [effectiveUser, household, isDemoMode, repo]
  );

  const logout = useCallback(async () => {
    if (isDemoMode) {
      exitDemoMode();
      return;
    }
    clearAllVaultPassphrases();
    setHousehold(null);
    setCategories([]);
    setBills([]);
    setPayments([]);
    setPrevPayments([]);
    setQuickTemplates([]);
    setQuickExpenses([]);
    setPrevQuickExpenses([]);
    setSavingsGoals([]);
    setIncomes([]);
    setSplits([]);
    setBankAccounts([]);
    setBankAccountsLoaded(false);
    setInvestments([]);
    if (auth) {
      await signOut(auth).catch(() => {});
    }
    await clearLocalFirestoreCache();
    window.location.reload();
  }, [isDemoMode, exitDemoMode]);

  const value = useMemo<AppContextValue>(
    () => ({
      isFirebaseConfigured,
      isDemoMode,
      enterDemoMode,
      exitDemoMode,
      authLoading,
      user: activeUser,
      household,
      householdLoading,
      categories,
      activeWriteScope: PERSONAL_SCOPE,
      bills,
      payments,
      prevMonthKey,
      prevPayments,
      quickTemplates,
      quickTemplatesLoaded,
      quickExpenses,
      prevQuickExpenses,
      savingsGoals,
      incomes,
      monthIncomes,
      splits,
      bankAccounts,
      bankAccountsLoaded,
      investments,
      selectedMonth,
      setSelectedMonth,
      privacyMode,
      togglePrivacyMode,
      lang,
      isPt: lang === 'pt',
      setLang,
      tx,
      repo,
      allowPublicSignup: ALLOW_PUBLIC_SIGNUP,
      loginWithFirebase,
      signupWithFirebase,
      updateUserDisplayName,
      logout,
      onboardingPreviewOpen,
      setOnboardingPreviewOpen,
      toasts,
      showToast,
      dismissToast,
    }),
    [
      isDemoMode,
      enterDemoMode,
      exitDemoMode,
      authLoading,
      activeUser,
      household,
      householdLoading,
      categories,
      bills,
      payments,
      prevMonthKey,
      prevPayments,
      quickTemplates,
      quickTemplatesLoaded,
      quickExpenses,
      prevQuickExpenses,
      savingsGoals,
      incomes,
      monthIncomes,
      splits,
      bankAccounts,
      bankAccountsLoaded,
      investments,
      selectedMonth,
      privacyMode,
      togglePrivacyMode,
      lang,
      setLang,
      tx,
      repo,
      loginWithFirebase,
      signupWithFirebase,
      updateUserDisplayName,
      logout,
      onboardingPreviewOpen,
      toasts,
      showToast,
      dismissToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider');
  return ctx;
}
