import type { DataRepository } from '../services/repository';
import { getSafeExternalUrl } from './format';
import type {
  BankAccount,
  Bill,
  CalendarEvent,
  Category,
  DocumentItem,
  HabitItem,
  HealthEntry,
  Household,
  IncomeEntry,
  NoteItem,
  Payment,
  QuickExpense,
  QuickTemplate,
  SavingsGoal,
  ShoppingItem,
  SplitDebt,
  TaskItem,
} from '../types';

export interface BackupPayload {
  version: 3;
  exportedAt: string;
  app: 'Radar Pessoal';
  spaceName: string;
  selectedMonth: string;
  categories: Category[];
  bills: Bill[];
  monthPayments: Payment[];
  quickTemplates: QuickTemplate[];
  monthQuickExpenses: QuickExpense[];
  savingsGoals: SavingsGoal[];
  incomes: IncomeEntry[];
  splits: SplitDebt[];
  bankAccounts?: BankAccount[];
  calendarEvents?: CalendarEvent[];
  tasks?: TaskItem[];
  healthEntries?: HealthEntry[];
  habits?: HabitItem[];
  notes?: NoteItem[];
  documents?: DocumentItem[];
  shoppingItems?: ShoppingItem[];
}

export interface BackupDataInput {
  household: Household;
  selectedMonth: string;
  categories: Category[];
  bills: Bill[];
  payments: Payment[];
  quickTemplates: QuickTemplate[];
  quickExpenses: QuickExpense[];
  savingsGoals: SavingsGoal[];
  incomes: IncomeEntry[];
  splits: SplitDebt[];
  bankAccounts?: BankAccount[];
  calendarEvents?: CalendarEvent[];
  tasks?: TaskItem[];
  healthEntries?: HealthEntry[];
  habits?: HabitItem[];
  notes?: NoteItem[];
  documents?: DocumentItem[];
  shoppingItems?: ShoppingItem[];
}

export function buildBackupPayload(data: BackupDataInput): BackupPayload {
  return {
    version: 3,
    exportedAt: new Date().toISOString(),
    app: 'Radar Pessoal',
    spaceName: data.household.name,
    selectedMonth: data.selectedMonth,
    categories: data.categories,
    bills: data.bills,
    monthPayments: data.payments,
    quickTemplates: data.quickTemplates,
    monthQuickExpenses: data.quickExpenses,
    savingsGoals: data.savingsGoals,
    incomes: data.incomes,
    splits: data.splits,
    bankAccounts: data.bankAccounts,
    calendarEvents: data.calendarEvents,
    tasks: data.tasks,
    healthEntries: data.healthEntries,
    habits: data.habits,
    notes: data.notes,
    documents: data.documents,
    shoppingItems: data.shoppingItems,
  };
}

export function countBackupItems(payload: BackupPayload): number {
  return (
    (payload.categories?.length ?? 0) +
    (payload.bills?.length ?? 0) +
    (payload.monthPayments?.length ?? 0) +
    (payload.quickTemplates?.length ?? 0) +
    (payload.monthQuickExpenses?.length ?? 0) +
    (payload.savingsGoals?.length ?? 0) +
    (payload.incomes?.length ?? 0) +
    (payload.splits?.length ?? 0) +
    (payload.bankAccounts?.length ?? 0) +
    (payload.calendarEvents?.length ?? 0) +
    (payload.tasks?.length ?? 0) +
    (payload.healthEntries?.length ?? 0) +
    (payload.habits?.length ?? 0) +
    (payload.notes?.length ?? 0) +
    (payload.documents?.length ?? 0) +
    (payload.shoppingItems?.length ?? 0)
  );
}

export function triggerJsonStringDownload(json: string, filename?: string): void {
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const datePart = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename ?? `radar-pessoal-backup_${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadJsonBackup(data: BackupDataInput, filename?: string): void {
  const payload = buildBackupPayload(data);
  const json = JSON.stringify(payload, null, 2);
  triggerJsonStringDownload(json, filename);
}

/** Restaura um ficheiro Backup JSON (v2 ou v3) adicionando os itens ao Firestore de forma segura */
export async function restoreJsonBackup(
  rawText: string,
  householdId: string,
  userUid: string,
  repo: DataRepository
): Promise<number> {
  const parsed = JSON.parse(rawText) as Partial<BackupPayload>;
  if (!parsed || typeof parsed !== 'object' || !parsed.exportedAt) {
    throw new Error('Ficheiro JSON inválido — não parece ser um backup do Radar.');
  }

  let restored = 0;

  if (Array.isArray(parsed.savingsGoals)) {
    for (const g of parsed.savingsGoals) {
      if (!g?.name || !g?.targetAmount) continue;
      await repo.saveSavingsGoal(householdId, {
        name: g.name,
        icon: g.icon || 'PiggyBank',
        color: g.color || '#0071E3',
        targetAmount: Number(g.targetAmount),
        currentAmount: Number(g.currentAmount || 0),
        targetMonth: g.targetMonth ?? null,
        notes: g.notes ?? '',
      });
      restored++;
    }
  }

  if (Array.isArray(parsed.calendarEvents)) {
    for (const ev of parsed.calendarEvents) {
      if (!ev?.title || !ev?.date) continue;
      await repo.saveCalendarEvent(householdId, {
        title: ev.title,
        kind: ev.kind || 'personal',
        date: ev.date,
        time: ev.time ?? '',
        location: ev.location ?? '',
        course: ev.course ?? '',
        weightPct: ev.weightPct ?? null,
        studyStatus: ev.studyStatus || 'todo',
        color: ev.color || '#0071E3',
        notes: ev.notes ?? '',
        completed: Boolean(ev.completed),
      });
      restored++;
    }
  }

  if (Array.isArray(parsed.tasks)) {
    for (const t of parsed.tasks) {
      if (!t?.title) continue;
      await repo.saveTask(householdId, {
        title: t.title,
        bucket: t.bucket || 'today',
        priority: t.priority || 'medium',
        dueDate: t.dueDate ?? null,
        tag: t.tag ?? '',
        completed: Boolean(t.completed),
        completedAt: t.completedAt ?? null,
        subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
        notes: t.notes ?? '',
      });
      restored++;
    }
  }

  if (Array.isArray(parsed.healthEntries)) {
    for (const h of parsed.healthEntries) {
      if (!h?.title) continue;
      await repo.saveHealthEntry(householdId, {
        entryType: h.entryType || 'consult',
        title: h.title,
        date: h.date ?? null,
        dosage: h.dosage ?? '',
        schedule: h.schedule ?? '',
        doctorOrPlace: h.doctorOrPlace ?? '',
        active: h.active !== false,
        takenDates: Array.isArray(h.takenDates) ? h.takenDates : [],
        cost: h.cost ?? null,
        notes: h.notes ?? '',
      });
      restored++;
    }
  }

  if (Array.isArray(parsed.habits)) {
    for (const h of parsed.habits) {
      if (!h?.name) continue;
      await repo.saveHabit(householdId, {
        name: h.name,
        icon: h.icon || 'Flame',
        color: h.color || '#10B981',
        targetPerWeek: Number(h.targetPerWeek || 7),
        completedDates: Array.isArray(h.completedDates) ? h.completedDates : [],
        sortOrder: Number(h.sortOrder || 0),
      });
      restored++;
    }
  }

  if (Array.isArray(parsed.notes)) {
    for (const n of parsed.notes) {
      if (!n?.title) continue;
      await repo.saveNote(householdId, {
        kind: n.kind === 'link' ? 'link' : 'note',
        title: n.title,
        content: n.content ?? '',
        url: getSafeExternalUrl(n.url) ?? '',
        tag: n.tag ?? '',
        color: n.color || '#0071E3',
        pinned: Boolean(n.pinned),
      });
      restored++;
    }
  }

  if (Array.isArray(parsed.documents)) {
    for (const d of parsed.documents) {
      if (!d?.title || !d?.expiryDate) continue;
      await repo.saveDocument(householdId, {
        title: d.title,
        docType: d.docType || 'other',
        expiryDate: d.expiryDate,
        referenceCode: d.referenceCode ?? '',
        provider: d.provider ?? '',
        notes: d.notes ?? '',
      });
      restored++;
    }
  }

  if (Array.isArray(parsed.shoppingItems)) {
    for (const s of parsed.shoppingItems) {
      if (!s?.title) continue;
      await repo.saveShoppingItem(householdId, {
        listKind: s.listKind === 'wishlist' ? 'wishlist' : 'groceries',
        title: s.title,
        quantity: s.quantity ?? '',
        estimatedPrice: s.estimatedPrice ?? null,
        url: getSafeExternalUrl(s.url) ?? '',
        category: s.category ?? '',
        priority: s.priority || 'medium',
        checked: Boolean(s.checked),
        notes: s.notes ?? '',
      });
      restored++;
    }
  }

  if (Array.isArray(parsed.bills) && parsed.bills.length > 0 && restored === 0) {
    // Caso seja um backup antigo só com contas
    for (const b of parsed.bills) {
      if (!b?.name || !b?.categoryId) continue;
      await repo.saveBill(householdId, { kind: 'shared' }, {
        name: b.name,
        categoryId: b.categoryId,
        amount: Number(b.amount || 0),
        isVariable: Boolean(b.isVariable),
        isDirectDebit: Boolean(b.isDirectDebit),
        paymentReference: b.paymentReference ?? '',
        irsCategory: b.irsCategory ?? 'none',
        dueDay: Number(b.dueDay || 1),
        frequency: b.frequency || 'monthly',
        startMonth: b.startMonth || '2026-01',
        endMonth: b.endMonth ?? null,
        isActive: b.isActive !== false,
        notes: b.notes ?? '',
        createdBy: userUid,
        accountId: b.accountId ?? null,
      });
      restored++;
    }
  }

  return restored;
}
