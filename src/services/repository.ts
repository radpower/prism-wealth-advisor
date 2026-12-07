import type {
  AppUser,
  BankAccount,
  Bill,
  CalendarEvent,
  Category,
  DocumentItem,
  HabitItem,
  HealthEntry,
  Household,
  IncomeEntry,
  InvestmentHolding,
  NoteItem,
  Payment,
  QuickExpense,
  QuickTemplate,
  ReceiptMeta,
  SavingsGoal,
  ShoppingItem,
  SpaceScope,
  SplitDebt,
  SplitStatus,
  StoredReceiptData,
  TaskItem,
} from '../types';

export type UnsubscribeFn = () => void;

export interface MarkPaidInput {
  bill: Bill;
  monthKey: string;
  amountPaid: number;
  user: AppUser;
  existingPayment: Payment | null;
  notes?: string;
  paidAt?: Date;
  accountId?: string | null;
}

export interface AddQuickExpenseInput {
  templateId: string | null;
  name: string;
  icon: string;
  color: string;
  categoryId: string;
  amount: number;
  monthKey: string;
  spentAt?: Date;
  notes?: string;
  accountId?: string | null;
}

export interface DataRepository {
  // Espaço Pessoal / Conta
  subscribeUserHouseholds(
    user: AppUser,
    onUpdate: (data: { active: Household | null }) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  createHousehold(name: string, user: AppUser, inviteEmail?: string): Promise<string>;
  updateHousehold(
    householdId: string,
    patch: {
      name?: string;
      monthlyBudget?: number | null;
      invitedEmails?: string[];
      memberDisplayName?: { uid: string; displayName: string };
    }
  ): Promise<void>;

  // Categorias
  subscribeCategories(
    householdId: string,
    onUpdate: (categories: Category[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveCategory(householdId: string, category: Omit<Category, 'id'>, id?: string): Promise<string>;
  deleteCategory(householdId: string, categoryId: string): Promise<void>;

  // Contas
  subscribeBills(
    householdId: string,
    scope: SpaceScope,
    onUpdate: (bills: Bill[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveBill(
    householdId: string,
    scope: SpaceScope,
    bill: Omit<Bill, 'id'>,
    id?: string
  ): Promise<string>;
  deleteBill(householdId: string, scope: SpaceScope, billId: string): Promise<void>;

  // Pagamentos
  subscribeMonthPayments(
    householdId: string,
    scope: SpaceScope,
    monthKey: string,
    onUpdate: (payments: Payment[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  getYearPayments(householdId: string, scope: SpaceScope, year: number): Promise<Payment[]>;
  getBillPaymentHistory(householdId: string, scope: SpaceScope, billId: string): Promise<Payment[]>;
  markBillPaid(householdId: string, scope: SpaceScope, input: MarkPaidInput): Promise<Payment>;
  markBillPending(
    householdId: string,
    scope: SpaceScope,
    bill: Bill,
    monthKey: string,
    existingPayment: Payment | null
  ): Promise<void>;
  deletePaymentRecord(householdId: string, scope: SpaceScope, payment: Payment): Promise<void>;

  // Comprovativos E2EE
  uploadReceipt(
    householdId: string,
    scope: SpaceScope,
    bill: Bill,
    monthKey: string,
    file: File,
    vaultPassphrase: string,
    user: AppUser,
    existingPayment: Payment | null,
    onProgress?: (percent: number) => void
  ): Promise<ReceiptMeta>;
  getReceiptPayload(
    householdId: string,
    scope: SpaceScope,
    receiptId: string
  ): Promise<StoredReceiptData | null>;
  deleteReceipt(householdId: string, scope: SpaceScope, payment: Payment): Promise<void>;

  // Gastos Rápidos (Atalhos de 1 toque + Registos Mensais)
  subscribeQuickTemplates(
    householdId: string,
    onUpdate: (templates: QuickTemplate[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveQuickTemplate(
    householdId: string,
    template: Omit<QuickTemplate, 'id'>,
    id?: string
  ): Promise<string>;
  deleteQuickTemplate(householdId: string, templateId: string): Promise<void>;
  seedDefaultQuickTemplates(householdId: string): Promise<void>;

  subscribeMonthQuickExpenses(
    householdId: string,
    monthKey: string,
    onUpdate: (expenses: QuickExpense[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  getYearQuickExpenses(householdId: string, year: number): Promise<QuickExpense[]>;
  addQuickExpense(householdId: string, input: AddQuickExpenseInput): Promise<string>;
  deleteQuickExpense(householdId: string, expenseId: string): Promise<void>;

  // Mealheiros / Metas de Poupança
  subscribeSavingsGoals(
    householdId: string,
    onUpdate: (goals: SavingsGoal[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveSavingsGoal(
    householdId: string,
    goal: Omit<SavingsGoal, 'id'>,
    id?: string
  ): Promise<string>;
  deleteSavingsGoal(householdId: string, goalId: string): Promise<void>;

  // Entradas / Orçamento Flexível (Salário, Bolsa, Dinheiro do Mês, Extras)
  subscribeIncomes(
    householdId: string,
    onUpdate: (incomes: IncomeEntry[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveIncome(
    householdId: string,
    income: Omit<IncomeEntry, 'id'>,
    id?: string,
    options?: { applyToAccount?: boolean }
  ): Promise<string>;
  deleteIncome(
    householdId: string,
    incomeId: string,
    options?: { reverseAccount?: { accountId: string; amount: number } }
  ): Promise<void>;

  // Acertos & MB WAY (splits)
  subscribeSplits(
    householdId: string,
    onUpdate: (splits: SplitDebt[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveSplit(
    householdId: string,
    split: Omit<SplitDebt, 'id' | 'createdAt'>,
    id?: string
  ): Promise<string>;
  setSplitStatus(
    householdId: string,
    split: SplitDebt,
    nextStatus: SplitStatus
  ): Promise<void>;
  deleteSplit(householdId: string, splitId: string): Promise<void>;

  // Cartões & Contas Bancárias (Novo Banco, Caixa Geral, Revolut...)
  subscribeBankAccounts(
    householdId: string,
    onUpdate: (accounts: BankAccount[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveBankAccount(
    householdId: string,
    account: Omit<BankAccount, 'id'>,
    id?: string
  ): Promise<string>;
  deleteBankAccount(householdId: string, accountId: string): Promise<void>;
  seedDefaultBankAccounts(householdId: string): Promise<void>;
  adjustBankAccountBalance(
    householdId: string,
    accountId: string,
    delta: number
  ): Promise<void>;
  transferBetweenAccounts(
    householdId: string,
    fromAccountId: string,
    toAccountId: string,
    amount: number
  ): Promise<void>;

  // Investimentos & Trading (investments)
  subscribeInvestments(
    householdId: string,
    onUpdate: (holdings: InvestmentHolding[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveInvestment(
    householdId: string,
    holding: Omit<InvestmentHolding, 'id'>,
    id?: string
  ): Promise<string>;
  deleteInvestment(householdId: string, holdingId: string): Promise<void>;

  // Agenda & Avaliações Uni (calendarEvents)
  subscribeCalendarEvents(
    householdId: string,
    onUpdate: (events: CalendarEvent[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveCalendarEvent(
    householdId: string,
    event: Omit<CalendarEvent, 'id'>,
    id?: string
  ): Promise<string>;
  deleteCalendarEvent(householdId: string, eventId: string): Promise<void>;

  // Tarefas (tasks)
  subscribeTasks(
    householdId: string,
    onUpdate: (tasks: TaskItem[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveTask(
    householdId: string,
    task: Omit<TaskItem, 'id'>,
    id?: string
  ): Promise<string>;
  deleteTask(householdId: string, taskId: string): Promise<void>;

  // Saúde & Medicação (healthEntries)
  subscribeHealthEntries(
    householdId: string,
    onUpdate: (entries: HealthEntry[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveHealthEntry(
    householdId: string,
    entry: Omit<HealthEntry, 'id'>,
    id?: string
  ): Promise<string>;
  deleteHealthEntry(householdId: string, entryId: string): Promise<void>;

  // Hábitos & Streaks (habits)
  subscribeHabits(
    householdId: string,
    onUpdate: (habits: HabitItem[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveHabit(
    householdId: string,
    habit: Omit<HabitItem, 'id'>,
    id?: string
  ): Promise<string>;
  deleteHabit(householdId: string, habitId: string): Promise<void>;

  // Notas & Links Úteis (notes)
  subscribeNotes(
    householdId: string,
    onUpdate: (notes: NoteItem[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveNote(
    householdId: string,
    note: Omit<NoteItem, 'id' | 'updatedAt'>,
    id?: string
  ): Promise<string>;
  deleteNote(householdId: string, noteId: string): Promise<void>;

  // Cofre de Documentos & Garantias (documents)
  subscribeDocuments(
    householdId: string,
    onUpdate: (docs: DocumentItem[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveDocument(
    householdId: string,
    docItem: Omit<DocumentItem, 'id'>,
    id?: string
  ): Promise<string>;
  deleteDocument(householdId: string, docId: string): Promise<void>;

  // Lista de Compras & Wishlist (shoppingItems)
  subscribeShoppingItems(
    householdId: string,
    onUpdate: (items: ShoppingItem[]) => void,
    onError: (err: Error) => void
  ): UnsubscribeFn;
  saveShoppingItem(
    householdId: string,
    item: Omit<ShoppingItem, 'id'>,
    id?: string
  ): Promise<string>;
  deleteShoppingItem(householdId: string, itemId: string): Promise<void>;
}
