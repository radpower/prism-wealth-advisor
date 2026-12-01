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
import { encryptFileToEnvelope } from '../lib/crypto';
import { DEFAULT_CATEGORIES, DEFAULT_QUICK_TEMPLATES } from '../lib/defaults';
import { db } from '../lib/firebase';
import type {
  Bill,
  Category,
  Household,
  HouseholdMember,
  Payment,
  ReceiptMeta,
  SpaceScope,
  StoredReceiptData,
} from '../types';
import { hubFirebaseRepository } from './hubFirebaseRepo';
import { walletFirebaseRepository } from './walletFirebaseRepo';
import type {
  DataRepository,
  MarkPaidInput,
  UnsubscribeFn,
} from './repository';

function requireDb() {
  if (!db) throw new Error('Firebase Firestore não configurado.');
  return db;
}

function scopedCollectionPath(
  householdId: string,
  scope: SpaceScope,
  sub: 'bills' | 'payments' | 'receipts'
): string[] {
  if (scope.kind === 'private') {
    return ['households', householdId, 'privateSpaces', scope.ownerUid, sub];
  }
  return ['households', householdId, sub];
}

function scopedCol(
  householdId: string,
  scope: SpaceScope,
  sub: 'bills' | 'payments' | 'receipts'
) {
  const firestore = requireDb();
  const segments = scopedCollectionPath(householdId, scope, sub);
  return collection(firestore, segments[0], ...segments.slice(1));
}

function scopedDoc(
  householdId: string,
  scope: SpaceScope,
  sub: 'bills' | 'payments' | 'receipts',
  docId: string
) {
  const firestore = requireDb();
  const segments = [...scopedCollectionPath(householdId, scope, sub), docId];
  return doc(firestore, segments[0], ...segments.slice(1));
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

function mapHousehold(id: string, data: Record<string, unknown>): Household {
  const rawMembers = (data.members as Record<string, Record<string, unknown>>) ?? {};
  const members: Record<string, HouseholdMember> = {};
  for (const [uid, info] of Object.entries(rawMembers)) {
    members[uid] = {
      displayName: String(info.displayName ?? 'Utilizador'),
      email: String(info.email ?? ''),
      role: info.role === 'owner' ? 'owner' : 'member',
      joinedAt: tsToIso(info.joinedAt) ?? new Date().toISOString(),
    };
  }
  const rawBudget = data.monthlyBudget;
  const monthlyBudget =
    typeof rawBudget === 'number' && Number.isFinite(rawBudget) && rawBudget >= 0
      ? rawBudget
      : null;

  return {
    id,
    name: String(data.name ?? 'As Minhas Finanças'),
    currency: 'EUR',
    monthlyBudget,
    memberUids: Array.isArray(data.memberUids) ? data.memberUids.map(String) : [],
    invitedEmails: Array.isArray(data.invitedEmails) ? data.invitedEmails.map(String) : [],
    members,
    createdAt: tsToIso(data.createdAt) ?? undefined,
    updatedAt: tsToIso(data.updatedAt) ?? undefined,
  };
}

function mapPayment(id: string, data: Record<string, unknown>): Payment {
  const rawReceipt = data.receipt as Record<string, unknown> | null | undefined;
  const receipt: ReceiptMeta | null = rawReceipt
    ? {
        receiptId: String(rawReceipt.receiptId ?? id),
        fileName: String(rawReceipt.fileName ?? 'comprovativo'),
        contentType: String(rawReceipt.contentType ?? 'image/webp'),
        sizeBytes: Number(rawReceipt.sizeBytes ?? 0),
        encrypted: rawReceipt.encrypted === true,
        uploadedByUid: String(rawReceipt.uploadedByUid ?? ''),
        uploadedAt: tsToIso(rawReceipt.uploadedAt) ?? new Date().toISOString(),
      }
    : null;

  return {
    id,
    billId: String(data.billId ?? ''),
    billNameSnapshot: String(data.billNameSnapshot ?? 'Conta'),
    categoryIdSnapshot: String(data.categoryIdSnapshot ?? ''),
    monthKey: String(data.monthKey ?? ''),
    status: data.status === 'paid' ? 'paid' : 'pending',
    expectedAmount: Number(data.expectedAmount ?? 0),
    amountPaid: Number(data.amountPaid ?? 0),
    paidByUid: data.paidByUid ? String(data.paidByUid) : null,
    paidByName: data.paidByName ? String(data.paidByName) : null,
    paidAt: tsToIso(data.paidAt),
    receipt,
    notes: String(data.notes ?? ''),
    accountId: data.accountId ? String(data.accountId) : null,
  };
}

function serializePaymentReceipt(receipt: ReceiptMeta | null | undefined) {
  if (!receipt) return null;
  return {
    receiptId: receipt.receiptId,
    fileName: receipt.fileName,
    contentType: receipt.contentType,
    sizeBytes: Math.round(receipt.sizeBytes),
    encrypted: Boolean(receipt.encrypted),
    uploadedByUid: receipt.uploadedByUid,
    uploadedAt: receipt.uploadedAt,
  };
}

export const firebaseRepository: DataRepository = {
  subscribeUserHouseholds(user, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const memberQuery = query(
      collection(firestore, 'households'),
      where('memberUids', 'array-contains', user.uid)
    );
    return onSnapshot(
      memberQuery,
      (snap) => {
        const first = snap.docs[0];
        onUpdate({ active: first ? mapHousehold(first.id, first.data()) : null });
      },
      (err) => onError(err)
    );
  },

  async createHousehold(name, user, inviteEmail): Promise<string> {
    const firestore = requireDb();
    const cleanedInvite = inviteEmail?.trim().toLowerCase();
    const invitedEmails =
      cleanedInvite && cleanedInvite !== user.email.trim().toLowerCase() ? [cleanedInvite] : [];

    const householdRef = await addDoc(collection(firestore, 'households'), {
      name: name.trim() || 'As Minhas Finanças',
      currency: 'EUR',
      monthlyBudget: null,
      memberUids: [user.uid],
      invitedEmails,
      members: {
        [user.uid]: {
          displayName: user.displayName || user.email.split('@')[0],
          email: user.email.trim().toLowerCase(),
          role: 'owner',
          joinedAt: serverTimestamp(),
        },
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const batch = writeBatch(firestore);
    for (const cat of DEFAULT_CATEGORIES) {
      const catRef = doc(collection(firestore, 'households', householdRef.id, 'categories'));
      batch.set(catRef, {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const tpl of DEFAULT_QUICK_TEMPLATES) {
      const tplRef = doc(collection(firestore, 'households', householdRef.id, 'quickTemplates'));
      batch.set(tplRef, {
        ...tpl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    return householdRef.id;
  },

  async updateHousehold(householdId, patch): Promise<void> {
    const firestore = requireDb();
    const refDoc = doc(firestore, 'households', householdId);
    const updates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.name !== undefined) {
      updates.name = patch.name.trim();
    }
    if (patch.monthlyBudget !== undefined) {
      updates.monthlyBudget =
        patch.monthlyBudget === null
          ? null
          : Math.min(1000000, Math.max(0, Number(patch.monthlyBudget)));
    }
    if (patch.invitedEmails !== undefined) {
      updates.invitedEmails = patch.invitedEmails
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 5);
    }
    if (patch.memberDisplayName) {
      updates[`members.${patch.memberDisplayName.uid}.displayName`] =
        patch.memberDisplayName.displayName.trim();
    }
    await updateDoc(refDoc, updates);
  },

  subscribeCategories(householdId, onUpdate, onError): UnsubscribeFn {
    const firestore = requireDb();
    const q = query(
      collection(firestore, 'households', householdId, 'categories'),
      orderBy('sortOrder', 'asc')
    );
    return onSnapshot(
      q,
      (snap) => {
        const list: Category[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? 'Categoria'),
            icon: String(data.icon ?? 'Tag'),
            color: String(data.color ?? '#64748B'),
            sortOrder: Number(data.sortOrder ?? 0),
            isDefault: Boolean(data.isDefault),
            monthlyBudget:
              typeof data.monthlyBudget === 'number' && data.monthlyBudget > 0
                ? data.monthlyBudget
                : null,
          };
        });
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveCategory(householdId, category, id): Promise<string> {
    const firestore = requireDb();
    const budgetVal =
      typeof category.monthlyBudget === 'number' && category.monthlyBudget > 0
        ? Math.round(category.monthlyBudget * 100) / 100
        : null;
    const payload = {
      name: category.name.trim(),
      icon: category.icon,
      color: category.color,
      sortOrder: Math.round(category.sortOrder),
      isDefault: Boolean(category.isDefault),
      monthlyBudget: budgetVal,
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(doc(firestore, 'households', householdId, 'categories', id), payload);
      return id;
    }

    const created = await addDoc(collection(firestore, 'households', householdId, 'categories'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return created.id;
  },

  async deleteCategory(householdId, categoryId): Promise<void> {
    const firestore = requireDb();
    await deleteDoc(doc(firestore, 'households', householdId, 'categories', categoryId));
  },

  subscribeBills(householdId, scope, onUpdate, onError): UnsubscribeFn {
    const q = query(scopedCol(householdId, scope, 'bills'));
    return onSnapshot(
      q,
      (snap) => {
        const list: Bill[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? 'Conta'),
            categoryId: String(data.categoryId ?? ''),
            amount: Number(data.amount ?? 0),
            isVariable: Boolean(data.isVariable),
            isDirectDebit: Boolean(data.isDirectDebit),
            paymentReference: String(data.paymentReference ?? ''),
            irsCategory: (data.irsCategory as Bill['irsCategory']) ?? 'none',
            dueDay: Number(data.dueDay ?? 1),
            frequency: (data.frequency as Bill['frequency']) ?? 'monthly',
            startMonth: String(data.startMonth ?? '2026-01'),
            endMonth: data.endMonth ? String(data.endMonth) : null,
            isActive: data.isActive !== false,
            notes: String(data.notes ?? ''),
            createdBy: String(data.createdBy ?? ''),
            accountId: data.accountId ? String(data.accountId) : null,
          };
        });
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async saveBill(householdId, scope, bill, id): Promise<string> {
    const payload = {
      name: bill.name.trim(),
      categoryId: bill.categoryId,
      amount: Math.max(0, Number(bill.amount)),
      isVariable: Boolean(bill.isVariable),
      isDirectDebit: Boolean(bill.isDirectDebit),
      paymentReference: (bill.paymentReference ?? '').trim().slice(0, 120),
      irsCategory: bill.irsCategory ?? 'none',
      dueDay: Math.min(31, Math.max(1, Math.round(bill.dueDay))),
      frequency: bill.frequency,
      startMonth: bill.startMonth,
      endMonth: bill.endMonth || null,
      isActive: Boolean(bill.isActive),
      notes: (bill.notes ?? '').trim().slice(0, 500),
      createdBy: bill.createdBy,
      accountId: bill.accountId ? bill.accountId.slice(0, 80) : null,
      updatedAt: serverTimestamp(),
    };

    if (id) {
      await updateDoc(scopedDoc(householdId, scope, 'bills', id), payload);
      return id;
    }

    const created = await addDoc(scopedCol(householdId, scope, 'bills'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return created.id;
  },

  async deleteBill(householdId, scope, billId): Promise<void> {
    const firestore = requireDb();

    const paymentsSnap = await getDocs(
      query(scopedCol(householdId, scope, 'payments'), where('billId', '==', billId))
    );

    const refsToDelete = [scopedDoc(householdId, scope, 'bills', billId)];
    for (const pDoc of paymentsSnap.docs) {
      refsToDelete.push(pDoc.ref);
      const data = pDoc.data();
      const rawReceipt = data.receipt as Record<string, unknown> | null | undefined;
      if (rawReceipt) {
        const receiptId = String(rawReceipt.receiptId ?? pDoc.id);
        refsToDelete.push(scopedDoc(householdId, scope, 'receipts', receiptId));
      }
    }

    const CHUNK_SIZE = 450;
    for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
      const batch = writeBatch(firestore);
      for (const ref of refsToDelete.slice(i, i + CHUNK_SIZE)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  },

  subscribeMonthPayments(householdId, scope, monthKey, onUpdate, onError): UnsubscribeFn {
    const q = query(
      scopedCol(householdId, scope, 'payments'),
      where('monthKey', '==', monthKey)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => mapPayment(d.id, d.data()));
        onUpdate(list);
      },
      (err) => onError(err)
    );
  },

  async getYearPayments(householdId, scope, year): Promise<Payment[]> {
    const q = query(
      scopedCol(householdId, scope, 'payments'),
      where('monthKey', '>=', `${year}-01`),
      where('monthKey', '<=', `${year}-12`)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPayment(d.id, d.data()));
  },

  async getBillPaymentHistory(householdId, scope, billId): Promise<Payment[]> {
    const q = query(
      scopedCol(householdId, scope, 'payments'),
      where('billId', '==', billId)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPayment(d.id, d.data()))
      .filter((p) => p.status === 'paid')
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  },

  async markBillPaid(householdId, scope, input: MarkPaidInput): Promise<Payment> {
    const firestore = requireDb();
    const paymentId = `${input.monthKey}_${input.bill.id}`;
    const paymentRef = scopedDoc(householdId, scope, 'payments', paymentId);
    const paidAtDate = input.paidAt ?? new Date();
    const paidAtIso = paidAtDate.toISOString();
    const safePaidByName = (input.user.displayName?.trim() || 'Utilizador').slice(0, 80);
    const safeAmount = Math.round(Math.max(0, Number(input.amountPaid)) * 100) / 100;
    const targetAccountId =
      input.accountId !== undefined
        ? input.accountId || null
        : input.bill.accountId || null;

    const docPayload = {
      billId: input.bill.id,
      billNameSnapshot: input.bill.name,
      categoryIdSnapshot: input.bill.categoryId,
      monthKey: input.monthKey,
      status: 'paid' as const,
      expectedAmount: Number(input.bill.amount),
      amountPaid: safeAmount,
      paidByUid: input.user.uid,
      paidByName: safePaidByName,
      paidAt: input.paidAt ? Timestamp.fromDate(input.paidAt) : serverTimestamp(),
      receipt: serializePaymentReceipt(input.existingPayment?.receipt),
      notes: (input.notes ?? input.existingPayment?.notes ?? '').trim().slice(0, 500),
      accountId: targetAccountId,
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(firestore);
    batch.set(paymentRef, docPayload);

    // Deduz do cartão escolhido (se ainda não estava pago neste mês)
    const wasAlreadyPaid = input.existingPayment?.status === 'paid';
    if (!wasAlreadyPaid && targetAccountId && safeAmount > 0) {
      const accRef = doc(firestore, 'households', householdId, 'bankAccounts', targetAccountId);
      const accSnap = await getDoc(accRef);
      if (accSnap.exists()) {
        batch.update(accRef, {
          balance: increment(-safeAmount),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();

    return {
      id: paymentId,
      billId: input.bill.id,
      billNameSnapshot: input.bill.name,
      categoryIdSnapshot: input.bill.categoryId,
      monthKey: input.monthKey,
      status: 'paid',
      expectedAmount: Number(input.bill.amount),
      amountPaid: safeAmount,
      paidByUid: input.user.uid,
      paidByName: safePaidByName,
      paidAt: paidAtIso,
      receipt: input.existingPayment?.receipt ?? null,
      notes: docPayload.notes,
      accountId: targetAccountId,
    };
  },

  async markBillPending(householdId, scope, bill, monthKey, existingPayment): Promise<void> {
    const firestore = requireDb();
    const paymentId = `${monthKey}_${bill.id}`;
    const paymentRef = scopedDoc(householdId, scope, 'payments', paymentId);
    const batch = writeBatch(firestore);

    if (existingPayment?.receipt) {
      batch.set(paymentRef, {
        billId: bill.id,
        billNameSnapshot: bill.name,
        categoryIdSnapshot: bill.categoryId,
        monthKey,
        status: 'pending',
        expectedAmount: Number(bill.amount),
        amountPaid: 0,
        paidByUid: null,
        paidByName: null,
        paidAt: null,
        receipt: serializePaymentReceipt(existingPayment.receipt),
        notes: existingPayment.notes ?? '',
        accountId: null,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.delete(paymentRef);
    }

    // Reembolsa automaticamente o cartão caso o pagamento anterior tivesse sido deduzido
    if (
      existingPayment?.status === 'paid' &&
      existingPayment.accountId &&
      existingPayment.amountPaid > 0
    ) {
      const accRef = doc(
        firestore,
        'households',
        householdId,
        'bankAccounts',
        existingPayment.accountId
      );
      const accSnap = await getDoc(accRef);
      if (accSnap.exists()) {
        batch.update(accRef, {
          balance: increment(Math.round(existingPayment.amountPaid * 100) / 100),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  },

  async deletePaymentRecord(householdId, scope, payment): Promise<void> {
    const firestore = requireDb();
    const batch = writeBatch(firestore);
    batch.delete(scopedDoc(householdId, scope, 'payments', payment.id));
    if (payment.receipt) {
      const receiptId = payment.receipt.receiptId || payment.id;
      batch.delete(scopedDoc(householdId, scope, 'receipts', receiptId));
    }
    await batch.commit();
  },

  async uploadReceipt(
    householdId,
    scope,
    bill,
    monthKey,
    file,
    vaultPassphrase,
    user,
    existingPayment,
    onProgress
  ): Promise<ReceiptMeta> {
    const firestore = requireDb();
    const paymentId = `${monthKey}_${bill.id}`;
    onProgress?.(25);

    const encryptedPayload = await encryptFileToEnvelope(file, vaultPassphrase);
    if (encryptedPayload.length > 985000) {
      throw new Error(
        'O ficheiro encriptado ultrapassa o limite do Firestore (700 KB). Tenta uma imagem mais leve.'
      );
    }
    onProgress?.(65);

    const nowIso = new Date().toISOString();
    const safeFileName = (file.name || 'comprovativo').slice(0, 200);
    const contentType = file.type || 'image/webp';
    const sizeBytes = Math.round(file.size);

    const receiptMeta: ReceiptMeta = {
      receiptId: paymentId,
      fileName: safeFileName,
      contentType,
      sizeBytes,
      encrypted: true,
      uploadedByUid: user.uid,
      uploadedAt: nowIso,
    };

    const receiptDocRef = scopedDoc(householdId, scope, 'receipts', paymentId);
    const paymentDocRef = scopedDoc(householdId, scope, 'payments', paymentId);

    const isAlreadyPaid = existingPayment?.status === 'paid';
    const batch = writeBatch(firestore);

    batch.set(receiptDocRef, {
      paymentId,
      monthKey,
      fileName: safeFileName,
      contentType,
      sizeBytes,
      encrypted: true,
      payload: encryptedPayload,
      uploadedByUid: user.uid,
      uploadedAt: serverTimestamp(),
    });

    batch.set(paymentDocRef, {
      billId: bill.id,
      billNameSnapshot: bill.name,
      categoryIdSnapshot: bill.categoryId,
      monthKey,
      status: isAlreadyPaid ? 'paid' : 'pending',
      expectedAmount: Number(bill.amount),
      amountPaid: isAlreadyPaid ? Number(existingPayment?.amountPaid ?? bill.amount) : 0,
      paidByUid: isAlreadyPaid ? existingPayment?.paidByUid ?? user.uid : null,
      paidByName: isAlreadyPaid ? existingPayment?.paidByName ?? user.displayName : null,
      paidAt:
        isAlreadyPaid && existingPayment?.paidAt
          ? Timestamp.fromDate(new Date(existingPayment.paidAt))
          : null,
      receipt: receiptMeta,
      notes: existingPayment?.notes ?? '',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    onProgress?.(100);
    return receiptMeta;
  },

  async getReceiptPayload(householdId, scope, receiptId): Promise<StoredReceiptData | null> {
    const snap = await getDoc(scopedDoc(householdId, scope, 'receipts', receiptId));
    if (!snap.exists()) return null;
    const data = snap.data();

    if (data.encrypted === true && typeof data.payload === 'string') {
      return {
        encrypted: true,
        payload: data.payload,
        contentType: String(data.contentType ?? 'application/octet-stream'),
      };
    }

    if (typeof data.dataUrl === 'string') {
      return {
        encrypted: false,
        payload: data.dataUrl,
        contentType: String(data.contentType ?? 'application/octet-stream'),
      };
    }

    return null;
  },

  async deleteReceipt(householdId, scope, payment): Promise<void> {
    const firestore = requireDb();
    const receiptId = payment.receipt?.receiptId ?? payment.id;
    const receiptDocRef = scopedDoc(householdId, scope, 'receipts', receiptId);
    const paymentDocRef = scopedDoc(householdId, scope, 'payments', payment.id);

    const batch = writeBatch(firestore);
    batch.delete(receiptDocRef);
    if (payment.status === 'pending') {
      batch.delete(paymentDocRef);
    } else {
      batch.update(paymentDocRef, {
        receipt: null,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  },

  // Carteira, Cartões, Gastos Rápidos, Mealheiros, Entradas & Acertos
  ...walletFirebaseRepository,

  // Centro Pessoal (Agenda, Tarefas, Saúde, Hábitos, Notas)
  ...hubFirebaseRepository,
};
