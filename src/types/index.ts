export type BillFrequency = 'once' | 'monthly' | 'bimonthly' | 'quarterly' | 'annual';

export type IrsCategory =
  | 'none'
  | 'general'
  | 'health'
  | 'education'
  | 'housing'
  | 'iva_benefit'
  | 'elderly';

export type PaymentStatus = 'paid' | 'pending';

export type StatusFilter = 'all' | 'pending' | 'paid';

export type DueAlertLevel = 'overdue' | 'soon' | 'normal' | 'paid';

export type SpaceScope =
  | { kind: 'shared' }
  | { kind: 'private'; ownerUid: string };

export interface HouseholdMember {
  displayName: string;
  email: string;
  role: 'owner' | 'member';
  joinedAt: string; // ISO string na UI
}

export interface Household {
  id: string;
  name: string;
  currency: 'EUR';
  monthlyBudget?: number | null;
  memberUids: string[];
  invitedEmails: string[];
  members: Record<string, HouseholdMember>;
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  sortOrder: number;
  isDefault: boolean;
  monthlyBudget?: number | null;
}

export interface Bill {
  id: string;
  name: string;
  categoryId: string;
  amount: number;
  isVariable: boolean;
  isDirectDebit?: boolean;
  paymentReference?: string;
  irsCategory?: IrsCategory;
  dueDay: number;
  frequency: BillFrequency;
  startMonth: string; // "YYYY-MM"
  endMonth: string | null;
  isActive: boolean;
  notes: string;
  createdBy: string;
  accountId?: string | null;
}

export interface ReceiptMeta {
  receiptId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  encrypted?: boolean;
  uploadedByUid: string;
  uploadedAt: string; // ISO string na UI
}

export interface StoredReceiptData {
  encrypted: boolean;
  payload: string; // "enc:v1:..." se encriptado, ou dataUrl legado
  contentType: string;
}

export interface Payment {
  id: string; // "{YYYY-MM}_{billId}"
  billId: string;
  billNameSnapshot: string;
  categoryIdSnapshot: string;
  monthKey: string; // "YYYY-MM"
  status: PaymentStatus;
  expectedAmount: number;
  amountPaid: number;
  paidByUid: string | null;
  paidByName: string | null;
  paidAt: string | null; // ISO string na UI
  receipt: ReceiptMeta | null;
  notes: string;
  accountId?: string | null;
}

/** Atalho de 1 toque para Gastos Rápidos (Gasolina, Transportes, Café, Supermercado, etc.) */
export interface QuickTemplate {
  id: string;
  name: string;
  icon: string;
  color: string;
  categoryId: string;
  defaultAmount: number;
  isVariable: boolean;
  monthlyLimit: number | null;
  sortOrder: number;
  accountId?: string | null;
}

/** Registo individual de um gasto rápido no mês */
export interface QuickExpense {
  id: string;
  templateId: string | null;
  name: string;
  icon: string;
  color: string;
  categoryId: string;
  amount: number;
  monthKey: string; // "YYYY-MM"
  spentAt: string; // ISO string na UI
  notes: string;
  accountId?: string | null;
}

/** Mealheiro / Meta de Poupança pessoal */
export interface SavingsGoal {
  id: string;
  name: string;
  icon: string;
  color: string;
  targetAmount: number;
  currentAmount: number;
  targetMonth: string | null; // "YYYY-MM" | null
  notes: string;
}

/** Entrada / Orçamento personalizável (ex: Salário, Bolsa, Dinheiro do Mês, Extra) */
export interface IncomeEntry {
  id: string;
  name: string;
  amount: number;
  isRecurring: boolean; // true = todos os meses a partir de monthKey; false = só no mês monthKey
  monthKey: string; // "YYYY-MM"
  endMonth: string | null; // "YYYY-MM" | null
  icon: string;
  color: string;
  notes: string;
  accountId?: string | null;
}

export type BankKey =
  | 'novobanco'
  | 'cgd'
  | 'revolut'
  | 'millennium'
  | 'santander'
  | 'activobank'
  | 'moey'
  | 'cash'
  | 'other';

/** Cartão / Conta Bancária pessoal (Novo Banco, Caixa Geral, Revolut, etc.) */
export interface BankAccount {
  id: string;
  name: string;
  bankKey: BankKey;
  balance: number;
  colorFrom: string;
  colorTo: string;
  last4: string;
  sortOrder: number;
}

export type SplitDirection = 'owed_to_me' | 'i_owe';
export type SplitStatus = 'open' | 'settled';

/** Acertos & MB WAY (quem me deve / a quem devo) */
export interface SplitDebt {
  id: string;
  personName: string;
  reason: string;
  amount: number;
  direction: SplitDirection;
  status: SplitStatus;
  settledAt: string | null; // ISO string na UI
  createdAt?: string;
  notes: string;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
}

export interface MonthlyBillItem {
  bill: Bill;
  payment: Payment | null;
  category: Category | null;
  isPaid: boolean;
  effectiveAmount: number;
  dueDate: Date;
  dueDayClamped: number;
  alertLevel: DueAlertLevel;
  daysUntilDue: number;
  scope?: SpaceScope;
  ownerLabel?: string;
  readOnly?: boolean;
}

export interface ReserveBreakdownItem {
  bill: Bill;
  category: Category | null;
  divisor: number;
  monthlyReserve: number;
}

export interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
  action?: ToastAction;
  count?: number;
}

// ============================================================================
// CENTRO PESSOAL — Agenda, Avaliações Uni, Tarefas, Hábitos, Saúde & Notas
// ============================================================================

export type HubSection = 'finance' | 'investments' | 'agenda' | 'routine' | 'wellness';

// ============================================================================
// INVESTIMENTOS & TRADING (Carteira, Ativos & Ligações de Mercado)
// ============================================================================

export type InvestmentAssetType = 'etf' | 'stock' | 'crypto' | 'bond' | 'commodity' | 'other';
export type InvestmentCurrency = 'EUR' | 'USD';

export interface InvestmentHolding {
  id: string;
  symbol: string; // Ex: "VWCE", "NVDA", "BTC"
  tradingViewSymbol: string; // Ex: "XETR:VWCE", "NASDAQ:NVDA", "BINANCE:BTCEUR"
  name: string;
  assetType: InvestmentAssetType;
  quantity: number;
  avgBuyPrice: number; // Na moeda do ativo
  currentPrice: number; // Fallback / último preço manual
  currency: InvestmentCurrency;
  broker: string; // Ex: "XTB", "Trading 212", "DEGIRO", "Binance", "Revolut"
  color: string; // Hex #RRGGBB
  notes: string;
}

export type CalendarEventKind =
  | 'uni_freq'
  | 'uni_exam'
  | 'uni_delivery'
  | 'health_consult'
  | 'health_exam'
  | 'personal'
  | 'other';

export type StudyStatus = 'todo' | 'reviewing' | 'done';

export interface CalendarEvent {
  id: string;
  title: string;
  kind: CalendarEventKind;
  date: string; // "YYYY-MM-DD"
  time: string; // "" | "HH:MM"
  location: string;
  course: string;
  weightPct: number | null;
  studyStatus: StudyStatus;
  color: string;
  notes: string;
  completed: boolean;
}

export type TaskBucket = 'today' | 'week' | 'later';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface TaskSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  bucket: TaskBucket;
  priority: TaskPriority;
  dueDate: string | null; // "YYYY-MM-DD" | null
  tag: string;
  completed: boolean;
  completedAt: string | null;
  subtasks: TaskSubtask[];
  notes: string;
}

export type HealthEntryType =
  | 'medication'
  | 'consult'
  | 'exam'
  | 'vaccine'
  | 'prescription';

export interface HealthEntry {
  id: string;
  entryType: HealthEntryType;
  title: string;
  date: string | null; // "YYYY-MM-DD" | null
  dosage: string;
  schedule: string;
  doctorOrPlace: string;
  active: boolean;
  takenDates: string[]; // ["YYYY-MM-DD", ...]
  cost: number | null;
  notes: string;
}

export interface HabitItem {
  id: string;
  name: string;
  icon: string;
  color: string;
  targetPerWeek: number; // 1..7
  completedDates: string[]; // ["YYYY-MM-DD", ...]
  sortOrder: number;
}

export type NoteKind = 'note' | 'link';

export interface NoteItem {
  id: string;
  kind: NoteKind;
  title: string;
  content: string;
  url: string;
  tag: string;
  color: string;
  pinned: boolean;
  updatedAt?: string;
}

export type DocumentItemType =
  | 'id_card'
  | 'driving_license'
  | 'passport'
  | 'transport_pass'
  | 'car_insurance'
  | 'car_inspection'
  | 'warranty'
  | 'other';

export interface DocumentItem {
  id: string;
  title: string;
  docType: DocumentItemType;
  expiryDate: string; // "YYYY-MM-DD"
  referenceCode: string;
  provider: string;
  notes: string;
}

export type ShoppingListKind = 'groceries' | 'wishlist';

export interface ShoppingItem {
  id: string;
  listKind: ShoppingListKind;
  title: string;
  quantity: string;
  estimatedPrice: number | null;
  url: string;
  category: string;
  priority: TaskPriority;
  checked: boolean;
  notes: string;
}
