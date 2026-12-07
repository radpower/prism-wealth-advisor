import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_BANK_ACCOUNTS, DEFAULT_QUICK_TEMPLATES } from '../lib/defaults';
import { db } from '../lib/firebase';
import type {
  BankAccount,
  BankKey,
  IncomeEntry,
  InvestmentAssetType,
  InvestmentCurrency,
  InvestmentHolding,
  QuickExpense,
  QuickTemplate,
  SavingsGoal,
  SplitDebt,
} from '../types';
import type { AddQuickExpenseInput, DataRepository, UnsubscribeFn } from './repository';

function requireDb() {
  if (!db) throw new Error('Firebase Firestore não configurado.');
  return db;
}

function tsToIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const fn = (value as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') return fn().toISOString();
  }
  return null;
}

function mapQuickTemplate(id: string, data: Record<string, unknown>): QuickTemplate {
  const rawLimit = data.monthlyLimit;
  const monthlyLimit =
    typeof rawLimit === 'number' && Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : null;
  return {
    id,
    name: String(data.name ?? 'Gasto'),
    icon: String(data.icon ?? 'Tag'),
    color: String(data.color ?? '#0071E3'),
    categoryId: String(data.categoryId ?? ''),
    defaultAmount: Number(data.defaultAmount ?? 0),
    isVariable: Boolean(data.isVariable),
    monthlyLimit,
    sortOrder: Number(data.sortOrder ?? 0),
    accountId: data.accountId ? String(data.accountId) : null,
  };
}

function mapQuickExpense(id: string, data: Record<string, unknown>): QuickExpense {
  return {
    id,
    templateId: data.templateId ? String(data.templateId) : null,
    name: String(data.name ?? 'Gasto rápido'),
    icon: String(data.icon ?? 'Tag'),
    color: String(data.color ?? '#0071E3'),
    categoryId: String(data.categoryId ?? ''),
    amount: Number(data.amount ?? 0),
    monthKey: String(data.monthKey ?? ''),
    spentAt: tsToIso(data.spentAt) ?? new Date().toISOString(),
    notes: String(data.notes ?? ''),
    accountId: data.accountId ? String(data.accountId) : null,
  };
}

function mapSavingsGoal(id: string, data: Record<string, unknown>): SavingsGoal {
  return {
    id,
    name: String(data.name ?? 'Mealheiro'),
    icon: String(data.icon ?? 'PiggyBank'),
    color: String(data.color ?? '#0071E3'),
    targetAmount: Math.max(1, Number(data.targetAmount ?? 1)),
    currentAmount: Math.max(0, Number(data.currentAmount ?? 0)),
    targetMonth: data.targetMonth ? String(data.targetMonth) : null,
    notes: String(data.notes ?? ''),
  };
}

function mapIncome(id: string, data: Record<string, unknown>): IncomeEntry {
  return {
    id,
    name: String(data.name ?? 'Entrada'),
    amount: Math.max(0, Number(data.amount ?? 0)),
    isRecurring: Boolean(data.isRecurring),
    monthKey: String(data.monthKey ?? '2026-01'),
    endMonth: data.endMonth ? String(data.endMonth) : null,
    icon: String(data.icon ?? 'Wallet'),
    color: String(data.color ?? '#10B981'),
    notes: String(data.notes ?? ''),
    accountId: data.accountId ? String(data.accountId) : null,
  };
}

function mapBankAccount(id: string, data: Record<string, unknown>): BankAccount {
  return {
    id,
    name: String(data.name ?? 'Cartão'),
    bankKey: (data.bankKey as BankKey) || 'other',
    balance: Number(data.balance ?? 0),
    colorFrom: String(data.colorFrom ?? '#0071E3'),
    colorTo: String(data.colorTo ?? '#004B99'),
    last4: String(data.last4 ?? ''),
    sortOrder: Number(data.sortOrder ?? 0),
  };
}

function mapSplit(id: string, data: Record<string, unknown>): SplitDebt {
  return {
    id,
    personName: String(data.personName ?? 'Amigo'),
    reason: String(data.reason ?? 'Acerto'),
    amount: Math.max(0, Number(data.amount ?? 0)),
    direction: data.direction === 'i_owe' ? 'i_owe' : 'owed_to_me',
    status: data.status === 'settled' ? 'settled' : 'open',
    settledAt: tsToIso(data.settledAt),
    createdAt: tsToIso(data.createdAt) ?? undefined,
    notes: String(data.notes ?? ''),
  };
}

const VALID_ASSET_TYPES: InvestmentAssetType[] = [
  'etf',
  'stock',
  'crypto',
  'bond',
  'commodity',
  'other',
];

function mapInvestment(id: string, data: Record<string, unknown>): InvestmentHolding {
  const rawType = String(data.assetType ?? 'stock') as InvestmentAssetType;
  const assetType: InvestmentAssetType = VALID_ASSET_TYPES.includes(rawType) ? rawType : 'other';
  const currency: InvestmentCurrency = data.currency === 'USD' ? 'USD' : 'EUR';
  return {
    id,
    symbol: String(data.symbol ?? 'ASSET').toUpperCase(),
    tradingViewSymbol: String(data.tradingViewSymbol ?? data.symbol ?? 'NASDAQ:AAPL'),
    name: String(data.name ?? 'Ativo'),
    assetType,
    quantity: Math.max(0, Number(data.quantity ?? 0)),
    avgBuyPrice: Math.max(0, Number(data.avgBuyPrice ?? 0)),
    currentPrice: Math.max(0, Number(data.currentPrice ?? data.avgBuyPrice ?? 0)),
    currency,
    broker: String(data.broker ?? ''),
    color: String(data.color ?? '#0071E3'),
    notes: String(data.notes ?? ''),
  };
}

type WalletRepositoryMethods = Pick<
  DataRepository,
  | 'subscribeQuickTemplates'
  | 'saveQuickTemplate'
  | 'deleteQuickTemplate'
  | 'seedDefaultQuickTemplates'
  | 'subscribeMonthQuickExpenses'
  | 'getYearQuickExpenses'
  | 'addQuickExpense'
  | 'deleteQuickExpense'
  | 'subscribeSavingsGoals'
  | 'saveSavingsGoal'
  | 'deleteSavingsGoal'
  | 'subscribeIncomes'
  | 'saveIncome'
  | 'deleteIncome'
  | 'subscribeSplits'
  | 'saveSplit'
  | 'setSplitStatus'
  | 'deleteSplit'
  | 'subscribeBankAccounts'
  | 'saveBankAccount'
  | 'deleteBankAccount'
  | 'seedDefaultBankAccounts'
  | 'adjustBankAccountBalance'
  | 'transferBetweenAccounts'
  | 'subscribeInvestments'
  | 'saveInvestment'
  | 'deleteInvestment'
>;

export const walletFirebaseRepository: WalletRepositoryMethods = {
  // GASTOS RÁPIDOS DE 1 TOQUE (quickTemplates + quickExpenses)
  subscribeQuickTemplates(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(
      collection(firestore, 'households', householdId, 'quickTemplates'),
      orderBy('sortOrder', 'asc')
    );
    return onSnapshot(
      q,
      (snap) => {
        onUpdate(snap.docs.map((d) => mapQuickTemplate(d.id, d.data())));
      },
      (err) => onError(err)
    );
  },

  async saveQuickTemplate(householdId, template, id): Promise<string> {
    const firestore = requireDb();
    const cleanLimit =
      template.monthlyLimit !== null &&
      Number.isFinite(template.monthlyLimit) &&
      template.monthlyLimit > 0
        ? Math.min(1000000, Number(template.monthlyLimit))
        : null;

    const payload = {
      name: template.name.trim().slice(0, 60),
      icon: template.icon,
      color: template.color,
      categoryId: (template.categoryId ?? '').slice(0, 80),
      defaultAmount: Math.min(1000000, Math.max(0, Number(template.defaultAmount))),
      isVariable: Boolean(template.isVariable),
      monthlyLimit: cleanLimit,
      sortOrder: Math.min(10000, Math.max(0, Math.round(template.sortOrder))),
      accountId: template.accountId ? template.accountId.slice(0, 80) : null,
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'quickTemplates', id), payload);
      return id;
    }

    const created = await addDoc(
      collection(firestore, 'households', householdId, 'quickTemplates'),
      { ...payload, createdAt: serverTimestamp() }
    );
    return created.id;
  },

  async deleteQuickTemplate(householdId, templateId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'quickTemplates', templateId));
  },

  async seedDefaultQuickTemplates(householdId): Promise<void> {
    const firestore = requireDb();
    const batch = writeBatch(firestore);
    for (const tpl of DEFAULT_QUICK_TEMPLATES) {
      const ref = doc(collection(firestore, 'households', householdId, 'quickTemplates'));
      batch.set(ref, {
        ...tpl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  },

  subscribeMonthQuickExpenses(householdId, monthKey, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(
      collection(firestore, 'households', householdId, 'quickExpenses'),
      where('monthKey', '==', monthKey)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapQuickExpense(d.id, d.data()))
          .sort((a, b) => new Date(b.spentAt).getTime() - new Date(a.spentAt).getTime());
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async getYearQuickExpenses(householdId, year): Promise<QuickExpense[]> {
    const firestore = requireDb();
    const q = query(
      collection(firestore, 'households', householdId, 'quickExpenses'),
      where('monthKey', '>=', `${year}-01`),
      where('monthKey', '<=', `${year}-12`)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapQuickExpense(d.id, d.data()));
  },

  async addQuickExpense(householdId, input: AddQuickExpenseInput): Promise<string> {
    const firestore = requireDb();
    const safeAmount =
      Math.round(Math.min(1000000, Math.max(0.01, Number(input.amount))) * 100) / 100;
    const accountId = input.accountId ? input.accountId.slice(0, 80) : null;
    const newRef = doc(collection(firestore, 'households', householdId, 'quickExpenses'));

    const batch = writeBatch(firestore);
    batch.set(newRef, {
      templateId: input.templateId ? input.templateId.slice(0, 80) : null,
      name: input.name.trim().slice(0, 80),
      icon: input.icon || 'Tag',
      color: input.color || '#0071E3',
      categoryId: (input.categoryId ?? '').slice(0, 80),
      amount: safeAmount,
      monthKey: input.monthKey,
      spentAt: input.spentAt ? Timestamp.fromDate(input.spentAt) : Timestamp.now(),
      notes: (input.notes ?? '').trim().slice(0, 200),
      accountId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (accountId) {
      const accRef = doc(firestore, 'households', householdId, 'bankAccounts', accountId);
      const accSnap = await getDoc(accRef);
      if (accSnap.exists()) {
        batch.update(accRef, {
          balance: increment(-safeAmount),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return newRef.id;
  },

  async deleteQuickExpense(householdId, expenseId): Promise<void> {
    const firestore = requireDb();
    const expRef = doc(firestore, 'households', householdId, 'quickExpenses', expenseId);
    const expSnap = await getDoc(expRef);
    const batch = writeBatch(firestore);
    batch.delete(expRef);

    if (expSnap.exists()) {
      const data = expSnap.data();
      const accId = data.accountId ? String(data.accountId) : null;
      const amt = Number(data.amount ?? 0);
      if (accId && amt > 0) {
        const accRef = doc(firestore, 'households', householdId, 'bankAccounts', accId);
        const accSnap = await getDoc(accRef);
        if (accSnap.exists()) {
          batch.update(accRef, {
            balance: increment(Math.round(amt * 100) / 100),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    await batch.commit();
  },

  // MEALHEIROS / METAS DE POUPANÇA (savingsGoals)
  subscribeSavingsGoals(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(collection(firestore, 'households', householdId, 'savingsGoals'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapSavingsGoal(d.id, d.data()))
          .sort((a, b) => b.currentAmount / b.targetAmount - a.currentAmount / a.targetAmount);
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveSavingsGoal(householdId, goal, id): Promise<string> {
    const firestore = requireDb();
    const validTargetMonth =
      goal.targetMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(goal.targetMonth)
        ? goal.targetMonth
        : null;
    const payload = {
      name: goal.name.trim().slice(0, 80),
      icon: goal.icon || 'PiggyBank',
      color: goal.color || '#0071E3',
      targetAmount: Math.min(1000000, Math.max(1, Number(goal.targetAmount))),
      currentAmount: Math.min(1000000, Math.max(0, Number(goal.currentAmount))),
      targetMonth: validTargetMonth,
      notes: (goal.notes ?? '').trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'savingsGoals', id), payload);
      return id;
    }

    const created = await addDoc(
      collection(firestore, 'households', householdId, 'savingsGoals'),
      { ...payload, createdAt: serverTimestamp() }
    );
    return created.id;
  },

  async deleteSavingsGoal(householdId, goalId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'savingsGoals', goalId));
  },

  // ENTRADAS & ORÇAMENTO FLEXÍVEL (incomes)
  subscribeIncomes(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(collection(firestore, 'households', householdId, 'incomes'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapIncome(d.id, d.data()))
          .sort((a, b) => {
            if (a.isRecurring !== b.isRecurring) return a.isRecurring ? -1 : 1;
            return b.amount - a.amount;
          });
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveIncome(householdId, income, id, options): Promise<string> {
    const firestore = requireDb();
    const safeAmount =
      Math.round(Math.min(1000000, Math.max(0.01, Number(income.amount))) * 100) / 100;
    const accountId = income.accountId ? income.accountId.slice(0, 80) : null;
    const validEnd =
      income.isRecurring && income.endMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(income.endMonth)
        ? income.endMonth
        : null;

    const payload = {
      name: income.name.trim().slice(0, 80),
      amount: safeAmount,
      isRecurring: Boolean(income.isRecurring),
      monthKey: income.monthKey,
      endMonth: validEnd,
      icon: income.icon || 'Wallet',
      color: income.color || '#10B981',
      notes: (income.notes ?? '').trim().slice(0, 200),
      accountId,
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'incomes', id), payload);
      return id;
    }

    const newRef = doc(collection(firestore, 'households', householdId, 'incomes'));
    const batch = writeBatch(firestore);
    batch.set(newRef, { ...payload, createdAt: serverTimestamp() });

    if (options?.applyToAccount && accountId) {
      const accRef = doc(firestore, 'households', householdId, 'bankAccounts', accountId);
      const accSnap = await getDoc(accRef);
      if (accSnap.exists()) {
        batch.update(accRef, {
          balance: increment(safeAmount),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return newRef.id;
  },

  async deleteIncome(householdId, incomeId, options): Promise<void> {
    const firestore = requireDb();
    const batch = writeBatch(firestore);
    batch.delete(doc(firestore, 'households', householdId, 'incomes', incomeId));

    if (options?.reverseAccount && options.reverseAccount.amount > 0) {
      const accRef = doc(
        firestore,
        'households',
        householdId,
        'bankAccounts',
        options.reverseAccount.accountId
      );
      const accSnap = await getDoc(accRef);
      if (accSnap.exists()) {
        batch.update(accRef, {
          balance: increment(-Math.round(options.reverseAccount.amount * 100) / 100),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  },

  // ACERTOS & MB WAY (splits)
  subscribeSplits(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(collection(firestore, 'households', householdId, 'splits'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapSplit(d.id, d.data()))
          .sort((a, b) => {
            if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
            const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return timeB - timeA;
          });
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveSplit(householdId, split, id): Promise<string> {
    const firestore = requireDb();
    const payload = {
      personName: split.personName.trim().slice(0, 60),
      reason: split.reason.trim().slice(0, 120),
      amount: Math.min(1000000, Math.max(0.01, Number(split.amount))),
      direction: split.direction,
      status: split.status,
      settledAt:
        split.status === 'settled'
          ? split.settledAt
            ? Timestamp.fromDate(new Date(split.settledAt))
            : Timestamp.now()
          : null,
      notes: (split.notes ?? '').trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'splits', id), payload);
      return id;
    }

    const created = await addDoc(collection(firestore, 'households', householdId, 'splits'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return created.id;
  },

  async setSplitStatus(householdId, split, nextStatus): Promise<void> {
    const firestore = requireDb();
    await updateDoc(doc(firestore, 'households', householdId, 'splits', split.id), {
      personName: split.personName.trim().slice(0, 60),
      reason: split.reason.trim().slice(0, 120),
      amount: Math.min(1000000, Math.max(0.01, Number(split.amount))),
      direction: split.direction,
      status: nextStatus,
      settledAt: nextStatus === 'settled' ? Timestamp.now() : null,
      notes: (split.notes ?? '').trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  },

  async deleteSplit(householdId, splitId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'splits', splitId));
  },

  // CARTÕES, CARTEIRA & CONTAS BANCÁRIAS (bankAccounts)
  subscribeBankAccounts(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(
      collection(firestore, 'households', householdId, 'bankAccounts'),
      orderBy('sortOrder', 'asc')
    );
    return onSnapshot(
      q,
      (snap) => {
        onUpdate(snap.docs.map((d) => mapBankAccount(d.id, d.data())));
      },
      (err) => onError(err)
    );
  },

  async saveBankAccount(householdId, account, id): Promise<string> {
    const firestore = requireDb();
    const safeBalance =
      Math.round(Math.min(1000000, Math.max(-1000000, Number(account.balance))) * 100) / 100;
    const payload = {
      name: account.name.trim().slice(0, 60),
      bankKey: account.bankKey,
      balance: safeBalance,
      colorFrom: account.colorFrom,
      colorTo: account.colorTo,
      last4: (account.last4 ?? '').replace(/\D/g, '').slice(0, 4),
      sortOrder: Math.min(10000, Math.max(0, Math.round(account.sortOrder))),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'bankAccounts', id), payload);
      return id;
    }

    const created = await addDoc(
      collection(firestore, 'households', householdId, 'bankAccounts'),
      { ...payload, createdAt: serverTimestamp() }
    );
    return created.id;
  },

  async deleteBankAccount(householdId, accountId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'bankAccounts', accountId));
  },

  async seedDefaultBankAccounts(householdId): Promise<void> {
    const firestore = requireDb();
    const batch = writeBatch(firestore);
    for (const acc of DEFAULT_BANK_ACCOUNTS) {
      const ref = doc(collection(firestore, 'households', householdId, 'bankAccounts'));
      batch.set(ref, {
        ...acc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  },

  async adjustBankAccountBalance(householdId, accountId, delta): Promise<void> {
    const firestore = requireDb();
    const rounded = Math.round(delta * 100) / 100;
    await updateDoc(doc(firestore, 'households', householdId, 'bankAccounts', accountId), {
      balance: increment(rounded),
      updatedAt: serverTimestamp(),
    });
  },

  async transferBetweenAccounts(householdId, fromAccountId, toAccountId, amount): Promise<void> {
    if (fromAccountId === toAccountId) return;
    const firestore = requireDb();
    const safeAmount =
      Math.round(Math.min(1000000, Math.max(0.01, Number(amount))) * 100) / 100;
    const batch = writeBatch(firestore);
    batch.update(doc(firestore, 'households', householdId, 'bankAccounts', fromAccountId), {
      balance: increment(-safeAmount),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(firestore, 'households', householdId, 'bankAccounts', toAccountId), {
      balance: increment(safeAmount),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  },

  // INVESTIMENTOS & TRADING (investments)
  subscribeInvestments(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(collection(firestore, 'households', householdId, 'investments'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapInvestment(d.id, d.data()))
          .sort((a, b) => b.quantity * b.currentPrice - a.quantity * a.currentPrice);
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveInvestment(householdId, holding, id): Promise<string> {
    const firestore = requireDb();
    const safeColor = /^#[0-9A-Fa-f]{6}$/.test(holding.color) ? holding.color : '#0071E3';
    const payload = {
      symbol: holding.symbol.trim().toUpperCase().slice(0, 24),
      tradingViewSymbol: holding.tradingViewSymbol.trim().toUpperCase().slice(0, 40),
      name: holding.name.trim().slice(0, 80),
      assetType: VALID_ASSET_TYPES.includes(holding.assetType) ? holding.assetType : 'other',
      quantity: Math.min(1000000000, Math.max(0, Number(holding.quantity))),
      avgBuyPrice: Math.min(10000000, Math.max(0, Number(holding.avgBuyPrice))),
      currentPrice: Math.min(10000000, Math.max(0, Number(holding.currentPrice))),
      currency: holding.currency === 'USD' ? 'USD' : 'EUR',
      broker: (holding.broker ?? '').trim().slice(0, 50),
      color: safeColor,
      notes: (holding.notes ?? '').trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'investments', id), payload);
      return id;
    }

    const created = await addDoc(collection(firestore, 'households', householdId, 'investments'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return created.id;
  },

  async deleteInvestment(householdId, holdingId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'investments', holdingId));
  },
};
