import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type {
  CalendarEvent,
  CalendarEventKind,
  DocumentItem,
  DocumentItemType,
  HabitItem,
  HealthEntry,
  HealthEntryType,
  NoteItem,
  NoteKind,
  ShoppingItem,
  ShoppingListKind,
  StudyStatus,
  TaskBucket,
  TaskItem,
  TaskPriority,
  TaskSubtask,
} from '../types';
import type { DataRepository, UnsubscribeFn } from './repository';

const DATE_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME_RE = /^[0-2]\d:[0-5]\d$/;
const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

function requireDb() {
  if (!db) throw new Error('Firebase Firestore não configurado.');
  return db;
}

function safeHex(color: string | undefined, fallback: string): string {
  return color && HEX_RE.test(color) ? color : fallback;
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

function mapCalendarEvent(id: string, data: Record<string, unknown>): CalendarEvent {
  const rawWeight = data.weightPct;
  const weightPct =
    typeof rawWeight === 'number' && Number.isFinite(rawWeight) && rawWeight >= 0
      ? rawWeight
      : null;
  return {
    id,
    title: String(data.title ?? 'Evento'),
    kind: (data.kind as CalendarEventKind) || 'personal',
    date: String(data.date ?? ''),
    time: String(data.time ?? ''),
    location: String(data.location ?? ''),
    course: String(data.course ?? ''),
    weightPct,
    studyStatus: (data.studyStatus as StudyStatus) || 'todo',
    color: safeHex(String(data.color ?? ''), '#0071E3'),
    notes: String(data.notes ?? ''),
    completed: Boolean(data.completed),
  };
}

function mapTask(id: string, data: Record<string, unknown>): TaskItem {
  const rawSubtasks = Array.isArray(data.subtasks) ? data.subtasks : [];
  const subtasks: TaskSubtask[] = rawSubtasks
    .filter((s): s is Record<string, unknown> => typeof s === 'object' && s !== null)
    .map((s, idx) => ({
      id: String(s.id ?? `sub-${idx}`),
      title: String(s.title ?? ''),
      done: Boolean(s.done),
    }))
    .filter((s) => s.title.length > 0);

  return {
    id,
    title: String(data.title ?? 'Tarefa'),
    bucket: (data.bucket as TaskBucket) || 'today',
    priority: (data.priority as TaskPriority) || 'medium',
    dueDate: data.dueDate ? String(data.dueDate) : null,
    tag: String(data.tag ?? ''),
    completed: Boolean(data.completed),
    completedAt: tsToIso(data.completedAt),
    subtasks,
    notes: String(data.notes ?? ''),
  };
}

function mapHealthEntry(id: string, data: Record<string, unknown>): HealthEntry {
  const rawCost = data.cost;
  const cost =
    typeof rawCost === 'number' && Number.isFinite(rawCost) && rawCost >= 0 ? rawCost : null;
  return {
    id,
    entryType: (data.entryType as HealthEntryType) || 'consult',
    title: String(data.title ?? 'Registo de Saúde'),
    date: data.date ? String(data.date) : null,
    dosage: String(data.dosage ?? ''),
    schedule: String(data.schedule ?? ''),
    doctorOrPlace: String(data.doctorOrPlace ?? ''),
    active: data.active !== false,
    takenDates: Array.isArray(data.takenDates) ? data.takenDates.map(String) : [],
    cost,
    notes: String(data.notes ?? ''),
  };
}

function mapHabit(id: string, data: Record<string, unknown>): HabitItem {
  return {
    id,
    name: String(data.name ?? 'Hábito'),
    icon: String(data.icon ?? 'Flame'),
    color: safeHex(String(data.color ?? ''), '#10B981'),
    targetPerWeek: Math.min(7, Math.max(1, Math.round(Number(data.targetPerWeek ?? 7)))),
    completedDates: Array.isArray(data.completedDates) ? data.completedDates.map(String) : [],
    sortOrder: Number(data.sortOrder ?? 0),
  };
}

function mapNote(id: string, data: Record<string, unknown>): NoteItem {
  return {
    id,
    kind: (data.kind as NoteKind) === 'link' ? 'link' : 'note',
    title: String(data.title ?? 'Nota'),
    content: String(data.content ?? ''),
    url: String(data.url ?? ''),
    tag: String(data.tag ?? ''),
    color: safeHex(String(data.color ?? ''), '#0071E3'),
    pinned: Boolean(data.pinned),
    updatedAt: tsToIso(data.updatedAt) ?? tsToIso(data.createdAt) ?? undefined,
  };
}

function mapDocument(id: string, data: Record<string, unknown>): DocumentItem {
  return {
    id,
    title: String(data.title ?? 'Documento'),
    docType: (data.docType as DocumentItemType) || 'other',
    expiryDate: String(data.expiryDate ?? ''),
    referenceCode: String(data.referenceCode ?? ''),
    provider: String(data.provider ?? ''),
    notes: String(data.notes ?? ''),
  };
}

function mapShoppingItem(id: string, data: Record<string, unknown>): ShoppingItem {
  const rawPrice = data.estimatedPrice;
  const estimatedPrice =
    typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : null;
  return {
    id,
    listKind: (data.listKind as ShoppingListKind) === 'wishlist' ? 'wishlist' : 'groceries',
    title: String(data.title ?? 'Item'),
    quantity: String(data.quantity ?? ''),
    estimatedPrice,
    url: String(data.url ?? ''),
    category: String(data.category ?? ''),
    priority: (data.priority as TaskPriority) || 'medium',
    checked: Boolean(data.checked),
    notes: String(data.notes ?? ''),
  };
}

type HubRepositoryMethods = Pick<
  DataRepository,
  | 'subscribeCalendarEvents'
  | 'saveCalendarEvent'
  | 'deleteCalendarEvent'
  | 'subscribeTasks'
  | 'saveTask'
  | 'deleteTask'
  | 'subscribeHealthEntries'
  | 'saveHealthEntry'
  | 'deleteHealthEntry'
  | 'subscribeHabits'
  | 'saveHabit'
  | 'deleteHabit'
  | 'subscribeNotes'
  | 'saveNote'
  | 'deleteNote'
  | 'subscribeDocuments'
  | 'saveDocument'
  | 'deleteDocument'
  | 'subscribeShoppingItems'
  | 'saveShoppingItem'
  | 'deleteShoppingItem'
>;

export const hubFirebaseRepository: HubRepositoryMethods = {
  // AGENDA & AVALIAÇÕES UNI (calendarEvents)
  subscribeCalendarEvents(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(collection(firestore, 'households', householdId, 'calendarEvents'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapCalendarEvent(d.id, d.data()))
          .sort((a, b) => {
            const cmp = a.date.localeCompare(b.date);
            if (cmp !== 0) return cmp;
            return (a.time || '99:99').localeCompare(b.time || '99:99');
          });
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveCalendarEvent(householdId, event, id): Promise<string> {
    const firestore = requireDb();
    const validDate = DATE_KEY_RE.test(event.date)
      ? event.date
      : new Date().toISOString().slice(0, 10);
    const validTime = TIME_RE.test(event.time.trim()) ? event.time.trim() : '';
    const weightPct =
      event.weightPct !== null &&
      event.weightPct !== undefined &&
      Number.isFinite(Number(event.weightPct))
        ? Math.round(Math.min(100, Math.max(0, Number(event.weightPct))) * 10) / 10
        : null;

    const payload = {
      title: event.title.trim().slice(0, 120),
      kind: event.kind,
      date: validDate,
      time: validTime,
      location: (event.location ?? '').trim().slice(0, 100),
      course: (event.course ?? '').trim().slice(0, 80),
      weightPct,
      studyStatus: event.studyStatus || 'todo',
      color: safeHex(event.color, '#0071E3'),
      notes: (event.notes ?? '').trim().slice(0, 500),
      completed: Boolean(event.completed),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'calendarEvents', id), payload);
      return id;
    }

    const created = await addDoc(
      collection(firestore, 'households', householdId, 'calendarEvents'),
      { ...payload, createdAt: serverTimestamp() }
    );
    return created.id;
  },

  async deleteCalendarEvent(householdId, eventId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'calendarEvents', eventId));
  },

  // TAREFAS (tasks)
  subscribeTasks(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(collection(firestore, 'households', householdId, 'tasks'));
    return onSnapshot(
      q,
      (snap) => {
        const prioRank = { high: 0, medium: 1, low: 2 };
        const list = snap.docs
          .map((d) => mapTask(d.id, d.data()))
          .sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            const p = prioRank[a.priority] - prioRank[b.priority];
            if (p !== 0) return p;
            return (a.dueDate ?? '9999-99-99').localeCompare(b.dueDate ?? '9999-99-99');
          });
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveTask(householdId, task, id): Promise<string> {
    const firestore = requireDb();
    const validDue = task.dueDate && DATE_KEY_RE.test(task.dueDate) ? task.dueDate : null;
    const cleanSubtasks = (task.subtasks ?? [])
      .slice(0, 20)
      .map((s, idx) => ({
        id: (s.id || `sub-${idx}`).slice(0, 40),
        title: s.title.trim().slice(0, 120),
        done: Boolean(s.done),
      }))
      .filter((s) => s.title.length > 0);

    const payload = {
      title: task.title.trim().slice(0, 140),
      bucket: task.bucket || 'today',
      priority: task.priority || 'medium',
      dueDate: validDue,
      tag: (task.tag ?? '').trim().slice(0, 40),
      completed: Boolean(task.completed),
      completedAt: task.completed
        ? task.completedAt
          ? Timestamp.fromDate(new Date(task.completedAt))
          : Timestamp.now()
        : null,
      subtasks: cleanSubtasks,
      notes: (task.notes ?? '').trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'tasks', id), payload);
      return id;
    }

    const created = await addDoc(collection(firestore, 'households', householdId, 'tasks'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return created.id;
  },

  async deleteTask(householdId, taskId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'tasks', taskId));
  },

  // SAÚDE & MEDICAÇÃO (healthEntries)
  subscribeHealthEntries(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(collection(firestore, 'households', householdId, 'healthEntries'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapHealthEntry(d.id, d.data()))
          .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveHealthEntry(householdId, entry, id): Promise<string> {
    const firestore = requireDb();
    const validDate = entry.date && DATE_KEY_RE.test(entry.date) ? entry.date : null;
    const cleanTaken = Array.from(
      new Set((entry.takenDates ?? []).filter((d) => DATE_KEY_RE.test(d)))
    )
      .sort()
      .slice(-55);
    const safeCost =
      entry.cost !== null && entry.cost !== undefined && Number.isFinite(Number(entry.cost))
        ? Math.round(Math.min(1000000, Math.max(0, Number(entry.cost))) * 100) / 100
        : null;

    const payload = {
      entryType: entry.entryType,
      title: entry.title.trim().slice(0, 120),
      date: validDate,
      dosage: (entry.dosage ?? '').trim().slice(0, 80),
      schedule: (entry.schedule ?? '').trim().slice(0, 80),
      doctorOrPlace: (entry.doctorOrPlace ?? '').trim().slice(0, 100),
      active: Boolean(entry.active),
      takenDates: cleanTaken,
      cost: safeCost,
      notes: (entry.notes ?? '').trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'healthEntries', id), payload);
      return id;
    }

    const created = await addDoc(
      collection(firestore, 'households', householdId, 'healthEntries'),
      { ...payload, createdAt: serverTimestamp() }
    );
    return created.id;
  },

  async deleteHealthEntry(householdId, entryId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'healthEntries', entryId));
  },

  // HÁBITOS & STREAKS (habits)
  subscribeHabits(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(
      collection(firestore, 'households', householdId, 'habits'),
      orderBy('sortOrder', 'asc')
    );
    return onSnapshot(
      q,
      (snap) => {
        onUpdate(snap.docs.map((d) => mapHabit(d.id, d.data())));
      },
      (err) => onError(err)
    );
  },

  async saveHabit(householdId, habit, id): Promise<string> {
    const firestore = requireDb();
    const cleanDates = Array.from(
      new Set((habit.completedDates ?? []).filter((d) => DATE_KEY_RE.test(d)))
    )
      .sort()
      .slice(-390);

    const payload = {
      name: habit.name.trim().slice(0, 60),
      icon: (habit.icon || 'Flame').slice(0, 40),
      color: safeHex(habit.color, '#10B981'),
      targetPerWeek: Math.min(7, Math.max(1, Math.round(Number(habit.targetPerWeek || 7)))),
      completedDates: cleanDates,
      sortOrder: Math.min(10000, Math.max(0, Math.round(Number(habit.sortOrder || 0)))),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'habits', id), payload);
      return id;
    }

    const created = await addDoc(collection(firestore, 'households', householdId, 'habits'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return created.id;
  },

  async deleteHabit(householdId, habitId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'habits', habitId));
  },

  // NOTAS & LINKS ÚTEIS (notes)
  subscribeNotes(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(collection(firestore, 'households', householdId, 'notes'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapNote(d.id, d.data()))
          .sort((a, b) => {
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            return (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');
          });
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveNote(householdId, note, id): Promise<string> {
    const firestore = requireDb();
    const payload = {
      kind: note.kind === 'link' ? 'link' : 'note',
      title: note.title.trim().slice(0, 120),
      content: (note.content ?? '').slice(0, 4000),
      url: (note.url ?? '').trim().slice(0, 500),
      tag: (note.tag ?? '').trim().slice(0, 40),
      color: safeHex(note.color, '#0071E3'),
      pinned: Boolean(note.pinned),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'notes', id), payload);
      return id;
    }

    const created = await addDoc(collection(firestore, 'households', householdId, 'notes'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return created.id;
  },

  async deleteNote(householdId, noteId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'notes', noteId));
  },

  // COFRE DE DOCUMENTOS & GARANTIAS (documents)
  subscribeDocuments(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(collection(firestore, 'households', householdId, 'documents'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapDocument(d.id, d.data()))
          .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveDocument(householdId, docItem, id): Promise<string> {
    const firestore = requireDb();
    const validDate = DATE_KEY_RE.test(docItem.expiryDate)
      ? docItem.expiryDate
      : new Date().toISOString().slice(0, 10);
    const payload = {
      title: docItem.title.trim().slice(0, 120),
      docType: docItem.docType || 'other',
      expiryDate: validDate,
      referenceCode: (docItem.referenceCode ?? '').trim().slice(0, 80),
      provider: (docItem.provider ?? '').trim().slice(0, 80),
      notes: (docItem.notes ?? '').trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'documents', id), payload);
      return id;
    }

    const created = await addDoc(collection(firestore, 'households', householdId, 'documents'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return created.id;
  },

  async deleteDocument(householdId, docId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'documents', docId));
  },

  // LISTA DE COMPRAS & WISHLIST (shoppingItems)
  subscribeShoppingItems(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(collection(firestore, 'households', householdId, 'shoppingItems'));
    return onSnapshot(
      q,
      (snap) => {
        const prioRank = { high: 0, medium: 1, low: 2 };
        const list = snap.docs
          .map((d) => mapShoppingItem(d.id, d.data()))
          .sort((a, b) => {
            if (a.checked !== b.checked) return a.checked ? 1 : -1;
            const p = prioRank[a.priority] - prioRank[b.priority];
            if (p !== 0) return p;
            return a.title.localeCompare(b.title, 'pt-PT');
          });
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveShoppingItem(householdId, item, id): Promise<string> {
    const firestore = requireDb();
    const safePrice =
      item.estimatedPrice !== null &&
      item.estimatedPrice !== undefined &&
      Number.isFinite(Number(item.estimatedPrice))
        ? Math.round(Math.min(1000000, Math.max(0, Number(item.estimatedPrice))) * 100) / 100
        : null;

    const payload = {
      listKind: item.listKind === 'wishlist' ? 'wishlist' : 'groceries',
      title: item.title.trim().slice(0, 120),
      quantity: (item.quantity ?? '').trim().slice(0, 30),
      estimatedPrice: safePrice,
      url: (item.url ?? '').trim().slice(0, 500),
      category: (item.category ?? '').trim().slice(0, 40),
      priority: item.priority || 'medium',
      checked: Boolean(item.checked),
      notes: (item.notes ?? '').trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'shoppingItems', id), payload);
      return id;
    }

    const created = await addDoc(
      collection(firestore, 'households', householdId, 'shoppingItems'),
      { ...payload, createdAt: serverTimestamp() }
    );
    return created.id;
  },

  async deleteShoppingItem(householdId, itemId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'shoppingItems', itemId));
  },
};
