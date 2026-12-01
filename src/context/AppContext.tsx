import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { clearAllVaultPassphrases } from '../lib/crypto';
import { auth, clearLocalFirestoreCache, isFirebaseConfigured } from '../lib/firebase';
import { getCurrentMonthKey, shiftMonthKey } from '../lib/format';
import { firebaseRepository } from '../services/firebaseRepo';
import type { DataRepository } from '../services/repository';
import type {
  AppUser,
  BankAccount,
  Bill,
  Category,
  Household,
  IncomeEntry,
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
  selectedMonth: string;
  setSelectedMonth: (monthKey: string) => void;
  privacyMode: boolean;
  togglePrivacyMode: () => void;
  repo: DataRepository;
  // Auth
  loginWithFirebase: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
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

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<AppUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);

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
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);
  const [privacyMode, setPrivacyMode] = useState<boolean>(readInitialPrivacy);

  const prevMonthKey = useMemo(() => shiftMonthKey(selectedMonth, -1), [selectedMonth]);

  useEffect(() => {
    document.documentElement.classList.toggle('privacy-mode', privacyMode);
    try {
      localStorage.setItem(PRIVACY_STORAGE_KEY, privacyMode ? '1' : '0');
    } catch {
      // ignore storage quota errors
    }
  }, [privacyMode]);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyMode((v) => !v);
  }, []);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'success', action?: ToastAction) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type, action }]);
      const durationMs = action ? 5500 : 3600;
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Ouvir estado de autenticação do Firebase
  useEffect(() => {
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
  }, []);

  const activeUser = useMemo<AppUser | null>(() => {
    if (!firebaseUser) return null;
    const memberName = household?.members[firebaseUser.uid]?.displayName;
    return memberName ? { ...firebaseUser, displayName: memberName } : firebaseUser;
  }, [firebaseUser, household]);

  const repo = firebaseRepository;

  // Subscrever espaço pessoal do utilizador
  useEffect(() => {
    if (!firebaseUser?.uid) {
      setHousehold(null);
      setHouseholdLoading(false);
      return;
    }

    setHouseholdLoading(true);
    const unsub = repo.subscribeUserHouseholds(
      firebaseUser,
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
  }, [firebaseUser, repo, showToast]);

  // Subscrever coleções globais do utilizador
  useEffect(() => {
    if (!household?.id || !firebaseUser?.uid) {
      setCategories([]);
      setBills([]);
      setQuickTemplates([]);
      setQuickTemplatesLoaded(false);
      setSavingsGoals([]);
      setIncomes([]);
      setSplits([]);
      setBankAccounts([]);
      setBankAccountsLoaded(false);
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

    return () => {
      unsubCats();
      unsubBills();
      unsubTemplates();
      unsubGoals();
      unsubIncomes();
      unsubSplits();
      unsubBanks();
    };
  }, [household?.id, firebaseUser?.uid, repo, showToast]);

  // Subscrever mês selecionado + mês anterior (para comparações reais e curva de gastos)
  useEffect(() => {
    if (!household?.id || !firebaseUser?.uid) {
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
  }, [household?.id, firebaseUser?.uid, selectedMonth, prevMonthKey, repo]);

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

  const logout = useCallback(async () => {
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
    if (auth) {
      await signOut(auth).catch(() => {});
    }
    await clearLocalFirestoreCache();
    window.location.reload();
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      isFirebaseConfigured,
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
      selectedMonth,
      setSelectedMonth,
      privacyMode,
      togglePrivacyMode,
      repo,
      loginWithFirebase,
      logout,
      toasts,
      showToast,
      dismissToast,
    }),
    [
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
      selectedMonth,
      privacyMode,
      togglePrivacyMode,
      repo,
      loginWithFirebase,
      logout,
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
