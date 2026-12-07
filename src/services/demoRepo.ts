import { DEFAULT_CATEGORIES } from '../lib/defaults';
import { getCurrentMonthKey, shiftMonthKey } from '../lib/format';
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
import type { AddQuickExpenseInput, DataRepository, MarkPaidInput, UnsubscribeFn } from './repository';

export const DEMO_USER: AppUser = {
  uid: 'demo-user-01',
  email: 'demo@prism.pt',
  displayName: 'João Silva',
};

export const DEMO_HOUSEHOLD_ID = 'demo-space-01';

function isoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isoDateTimeOffset(daysOffset: number, hour = 11): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, 25, 0, 0);
  return d.toISOString();
}

function buildPastHabitDates(count: number, skipEvery = 5): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    if (i > 2 && i % skipEvery === 0) continue;
    out.push(isoDateOffset(-i));
  }
  return out;
}

class DemoRepository implements DataRepository {
  private listeners = new Map<string, Set<() => void>>();
  private idCounter = 1000;

  private household: Household;
  private categories: Category[] = [];
  private bills: Bill[] = [];
  private payments: Payment[] = [];
  private quickTemplates: QuickTemplate[] = [];
  private quickExpenses: QuickExpense[] = [];
  private savingsGoals: SavingsGoal[] = [];
  private incomes: IncomeEntry[] = [];
  private splits: SplitDebt[] = [];
  private bankAccounts: BankAccount[] = [];
  private investments: InvestmentHolding[] = [];
  private calendarEvents: CalendarEvent[] = [];
  private tasks: TaskItem[] = [];
  private healthEntries: HealthEntry[] = [];
  private habits: HabitItem[] = [];
  private notes: NoteItem[] = [];
  private documents: DocumentItem[] = [];
  private shoppingItems: ShoppingItem[] = [];

  constructor() {
    const curMonth = getCurrentMonthKey();
    const prevMonth = shiftMonthKey(curMonth, -1);

    this.household = {
      id: DEMO_HOUSEHOLD_ID,
      name: 'Espaço Demo',
      currency: 'EUR',
      memberUids: [DEMO_USER.uid],
      members: {
        [DEMO_USER.uid]: {
          email: DEMO_USER.email,
          displayName: DEMO_USER.displayName,
          role: 'owner',
          joinedAt: isoDateTimeOffset(-90),
        },
      },
      invitedEmails: [],
      monthlyBudget: null,
      createdAt: isoDateTimeOffset(-90),
    };

    this.categories = DEFAULT_CATEGORIES.map((c, i) => ({
      ...c,
      id: `cat-${i + 1}`,
      monthlyBudget:
        c.name === 'Casa & Energia'
          ? 90
          : c.name === 'Subscrições'
          ? 60
          : c.name === 'Carro'
          ? 120
          : null,
    }));

    this.bankAccounts = [
      {
        id: 'acc-nb',
        name: 'Novo Banco',
        bankKey: 'novobanco',
        balance: 2145.8,
        colorFrom: '#007A53',
        colorTo: '#00422D',
        last4: '4821',
        sortOrder: 0,
      },
      {
        id: 'acc-cgd',
        name: 'Caixa Geral',
        bankKey: 'cgd',
        balance: 840.5,
        colorFrom: '#005AA9',
        colorTo: '#002D5A',
        last4: '1904',
        sortOrder: 1,
      },
      {
        id: 'acc-rev',
        name: 'Revolut',
        bankKey: 'revolut',
        balance: 218.35,
        colorFrom: '#1C1C22',
        colorTo: '#353542',
        last4: '7742',
        sortOrder: 2,
      },
      {
        id: 'acc-cash',
        name: 'Carteira',
        bankKey: 'cash',
        balance: 45.0,
        colorFrom: '#475569',
        colorTo: '#1E293B',
        last4: '',
        sortOrder: 3,
      },
    ];

    this.investments = [
      {
        id: 'inv-vwce',
        symbol: 'VWCE',
        tradingViewSymbol: 'XETR:VWCE',
        name: 'Vanguard FTSE All-World Acc',
        assetType: 'etf',
        quantity: 38,
        avgBuyPrice: 112.4,
        currentPrice: 131.8,
        currency: 'EUR',
        broker: 'XTB',
        color: '#0071E3',
        notes: 'DCA mensal de longo prazo (sem comissões)',
      },
      {
        id: 'inv-sxr8',
        symbol: 'SXR8',
        tradingViewSymbol: 'XETR:SXR8',
        name: 'iShares Core S&P 500 Acc',
        assetType: 'etf',
        quantity: 6.5,
        avgBuyPrice: 518.0,
        currentPrice: 598.4,
        currency: 'EUR',
        broker: 'DEGIRO',
        color: '#6366F1',
        notes: 'Exposição EUA core',
      },
      {
        id: 'inv-nvda',
        symbol: 'NVDA',
        tradingViewSymbol: 'NASDAQ:NVDA',
        name: 'NVIDIA Corp.',
        assetType: 'stock',
        quantity: 18,
        avgBuyPrice: 94.5,
        currentPrice: 138.2,
        currency: 'USD',
        broker: 'Trading 212',
        color: '#10B981',
        notes: 'AI & Data Center growth',
      },
      {
        id: 'inv-aapl',
        symbol: 'AAPL',
        tradingViewSymbol: 'NASDAQ:AAPL',
        name: 'Apple Inc.',
        assetType: 'stock',
        quantity: 8,
        avgBuyPrice: 189.0,
        currentPrice: 229.5,
        currency: 'USD',
        broker: 'Trading 212',
        color: '#64748B',
        notes: 'Posição core tech',
      },
      {
        id: 'inv-btc',
        symbol: 'BTC',
        tradingViewSymbol: 'BINANCE:BTCEUR',
        name: 'Bitcoin',
        assetType: 'crypto',
        quantity: 0.042,
        avgBuyPrice: 54200,
        currentPrice: 84500,
        currency: 'EUR',
        broker: 'Binance',
        color: '#F59E0B',
        notes: 'Reserva digital cold storage',
      },
      {
        id: 'inv-sol',
        symbol: 'SOL',
        tradingViewSymbol: 'BINANCE:SOLEUR',
        name: 'Solana',
        assetType: 'crypto',
        quantity: 5.5,
        avgBuyPrice: 118.0,
        currentPrice: 182.0,
        currency: 'EUR',
        broker: 'Binance',
        color: '#8B5CF6',
        notes: 'Staking líquido',
      },
    ];

    this.incomes = [
      {
        id: 'inc-1',
        name: 'Salário Mensal',
        amount: 1450,
        isRecurring: true,
        monthKey: prevMonth,
        endMonth: null,
        icon: 'Landmark',
        color: '#10B981',
        notes: 'Transferência mensal',
        accountId: 'acc-nb',
      },
      {
        id: 'inc-2',
        name: 'Projeto Freelance',
        amount: 280,
        isRecurring: false,
        monthKey: curMonth,
        endMonth: null,
        icon: 'Sparkles',
        color: '#0071E3',
        notes: 'Design de landing page',
        accountId: 'acc-rev',
      },
    ];

    this.bills = [
      {
        id: 'bill-edp',
        name: 'EDP Energia',
        categoryId: 'cat-1',
        amount: 54.2,
        isVariable: true,
        isDirectDebit: true,
        paymentReference: '',
        irsCategory: 'general',
        dueDay: 5,
        frequency: 'monthly',
        startMonth: prevMonth,
        endMonth: null,
        isActive: true,
        notes: 'Fatura eletricidade',
        createdBy: DEMO_USER.uid,
        accountId: 'acc-nb',
      },
      {
        id: 'bill-vodafone',
        name: 'Vodafone Fibra',
        categoryId: 'cat-2',
        amount: 38.9,
        isVariable: false,
        isDirectDebit: true,
        paymentReference: '',
        irsCategory: 'general',
        dueDay: 10,
        frequency: 'monthly',
        startMonth: prevMonth,
        endMonth: null,
        isActive: true,
        notes: 'Internet casa + telemóvel',
        createdBy: DEMO_USER.uid,
        accountId: 'acc-nb',
      },
      {
        id: 'bill-spotify',
        name: 'Spotify Duo',
        categoryId: 'cat-3',
        amount: 11.99,
        isVariable: false,
        isDirectDebit: true,
        paymentReference: '',
        irsCategory: 'none',
        dueDay: 12,
        frequency: 'monthly',
        startMonth: prevMonth,
        endMonth: null,
        isActive: true,
        notes: '',
        createdBy: DEMO_USER.uid,
        accountId: 'acc-rev',
      },
      {
        id: 'bill-netflix',
        name: 'Netflix',
        categoryId: 'cat-3',
        amount: 15.99,
        isVariable: false,
        isDirectDebit: true,
        paymentReference: '',
        irsCategory: 'none',
        dueDay: 18,
        frequency: 'monthly',
        startMonth: prevMonth,
        endMonth: null,
        isActive: true,
        notes: 'Plano Standard',
        createdBy: DEMO_USER.uid,
        accountId: 'acc-rev',
      },
      {
        id: 'bill-gemini',
        name: 'Google Gemini PRO',
        categoryId: 'cat-3',
        amount: 21.99,
        isVariable: false,
        isDirectDebit: true,
        paymentReference: '',
        irsCategory: 'none',
        dueDay: 24,
        frequency: 'monthly',
        startMonth: prevMonth,
        endMonth: null,
        isActive: true,
        notes: 'Subscrição IA + 2 TB',
        createdBy: DEMO_USER.uid,
        accountId: 'acc-nb',
      },
      {
        id: 'bill-solinca',
        name: 'Solinca Ginásio',
        categoryId: 'cat-5',
        amount: 39.9,
        isVariable: false,
        isDirectDebit: true,
        paymentReference: '',
        irsCategory: 'iva_benefit',
        dueDay: 26,
        frequency: 'monthly',
        startMonth: prevMonth,
        endMonth: null,
        isActive: true,
        notes: 'Mensalidade livre-trânsito',
        createdBy: DEMO_USER.uid,
        accountId: 'acc-cgd',
      },
      {
        id: 'bill-viaverde',
        name: 'Via Verde',
        categoryId: 'cat-4',
        amount: 24.5,
        isVariable: true,
        isDirectDebit: false,
        paymentReference: '',
        irsCategory: 'none',
        dueDay: 28,
        frequency: 'monthly',
        startMonth: prevMonth,
        endMonth: null,
        isActive: true,
        notes: 'Portagens do mês',
        createdBy: DEMO_USER.uid,
        accountId: 'acc-nb',
      },
    ];

    this.payments = [
      {
        id: `${curMonth}_bill-edp`,
        billId: 'bill-edp',
        billNameSnapshot: 'EDP Energia',
        categoryIdSnapshot: 'cat-1',
        monthKey: curMonth,
        status: 'paid',
        expectedAmount: 54.2,
        amountPaid: 54.2,
        paidAt: isoDateTimeOffset(-4, 9),
        paidByUid: DEMO_USER.uid,
        paidByName: DEMO_USER.displayName,
        notes: '',
        receipt: null,
        accountId: 'acc-nb',
      },
      {
        id: `${curMonth}_bill-vodafone`,
        billId: 'bill-vodafone',
        billNameSnapshot: 'Vodafone Fibra',
        categoryIdSnapshot: 'cat-2',
        monthKey: curMonth,
        status: 'paid',
        expectedAmount: 38.9,
        amountPaid: 38.9,
        paidAt: isoDateTimeOffset(-2, 10),
        paidByUid: DEMO_USER.uid,
        paidByName: DEMO_USER.displayName,
        notes: '',
        receipt: null,
        accountId: 'acc-nb',
      },
      {
        id: `${curMonth}_bill-spotify`,
        billId: 'bill-spotify',
        billNameSnapshot: 'Spotify Duo',
        categoryIdSnapshot: 'cat-3',
        monthKey: curMonth,
        status: 'paid',
        expectedAmount: 11.99,
        amountPaid: 11.99,
        paidAt: isoDateTimeOffset(-1, 14),
        paidByUid: DEMO_USER.uid,
        paidByName: DEMO_USER.displayName,
        notes: '',
        receipt: null,
        accountId: 'acc-rev',
      },
      // Pagamentos do mês anterior para gráficos comparativos
      {
        id: `${prevMonth}_bill-edp`,
        billId: 'bill-edp',
        billNameSnapshot: 'EDP Energia',
        categoryIdSnapshot: 'cat-1',
        monthKey: prevMonth,
        status: 'paid',
        expectedAmount: 61.8,
        amountPaid: 61.8,
        paidAt: isoDateTimeOffset(-34, 9),
        paidByUid: DEMO_USER.uid,
        paidByName: DEMO_USER.displayName,
        notes: '',
        receipt: null,
        accountId: 'acc-nb',
      },
      {
        id: `${prevMonth}_bill-vodafone`,
        billId: 'bill-vodafone',
        billNameSnapshot: 'Vodafone Fibra',
        categoryIdSnapshot: 'cat-2',
        monthKey: prevMonth,
        status: 'paid',
        expectedAmount: 38.9,
        amountPaid: 38.9,
        paidAt: isoDateTimeOffset(-32, 10),
        paidByUid: DEMO_USER.uid,
        paidByName: DEMO_USER.displayName,
        notes: '',
        receipt: null,
        accountId: 'acc-nb',
      },
      {
        id: `${prevMonth}_bill-netflix`,
        billId: 'bill-netflix',
        billNameSnapshot: 'Netflix',
        categoryIdSnapshot: 'cat-3',
        monthKey: prevMonth,
        status: 'paid',
        expectedAmount: 15.99,
        amountPaid: 15.99,
        paidAt: isoDateTimeOffset(-29, 12),
        paidByUid: DEMO_USER.uid,
        paidByName: DEMO_USER.displayName,
        notes: '',
        receipt: null,
        accountId: 'acc-rev',
      },
    ];

    this.quickTemplates = [
      {
        id: 'qt-uber',
        name: 'Uber',
        icon: 'Car',
        color: '#111111',
        categoryId: 'cat-4',
        defaultAmount: 8.5,
        isVariable: true,
        monthlyLimit: 60,
        sortOrder: 0,
        accountId: 'acc-rev',
      },
      {
        id: 'qt-continente',
        name: 'Continente',
        icon: 'ShoppingCart',
        color: '#E30613',
        categoryId: '',
        defaultAmount: 30,
        isVariable: true,
        monthlyLimit: 220,
        sortOrder: 1,
        accountId: 'acc-nb',
      },
      {
        id: 'qt-galp',
        name: 'Galp',
        icon: 'Fuel',
        color: '#FF5000',
        categoryId: 'cat-4',
        defaultAmount: 45,
        isVariable: true,
        monthlyLimit: 140,
        sortOrder: 2,
        accountId: 'acc-nb',
      },
      {
        id: 'qt-cafe',
        name: 'Café',
        icon: 'Coffee',
        color: '#8B5CF6',
        categoryId: '',
        defaultAmount: 1.2,
        isVariable: false,
        monthlyLimit: 25,
        sortOrder: 3,
        accountId: 'acc-cash',
      },
      {
        id: 'qt-rest',
        name: 'Comer fora',
        icon: 'Utensils',
        color: '#EC4899',
        categoryId: '',
        defaultAmount: 14,
        isVariable: true,
        monthlyLimit: 100,
        sortOrder: 4,
        accountId: 'acc-rev',
      },
    ];

    this.quickExpenses = [
      {
        id: 'qe-1',
        templateId: 'qt-continente',
        name: 'Continente',
        icon: 'ShoppingCart',
        color: '#E30613',
        categoryId: '',
        amount: 42.8,
        monthKey: curMonth,
        spentAt: isoDateTimeOffset(-1, 18),
        notes: 'Compras da semana',
        accountId: 'acc-nb',
      },
      {
        id: 'qe-2',
        templateId: 'qt-uber',
        name: 'Uber',
        icon: 'Car',
        color: '#111111',
        categoryId: 'cat-4',
        amount: 8.4,
        monthKey: curMonth,
        spentAt: isoDateTimeOffset(0, 10),
        notes: 'Ida para o centro',
        accountId: 'acc-rev',
      },
      {
        id: 'qe-3',
        templateId: 'qt-galp',
        name: 'Galp',
        icon: 'Fuel',
        color: '#FF5000',
        categoryId: 'cat-4',
        amount: 45.0,
        monthKey: curMonth,
        spentAt: isoDateTimeOffset(-3, 15),
        notes: 'Combustível',
        accountId: 'acc-nb',
      },
      {
        id: 'qe-4',
        templateId: 'qt-cafe',
        name: 'Café',
        icon: 'Coffee',
        color: '#8B5CF6',
        categoryId: '',
        amount: 1.2,
        monthKey: curMonth,
        spentAt: isoDateTimeOffset(0, 9),
        notes: '',
        accountId: 'acc-cash',
      },
      {
        id: 'qe-5',
        templateId: 'qt-rest',
        name: "McDonald's",
        icon: 'Utensils',
        color: '#FFBC0D',
        categoryId: '',
        amount: 11.5,
        monthKey: curMonth,
        spentAt: isoDateTimeOffset(-2, 20),
        notes: 'Jantar rápido',
        accountId: 'acc-rev',
      },
    ];

    this.savingsGoals = [
      {
        id: 'goal-1',
        name: 'Férias nos Açores',
        icon: 'Plane',
        color: '#0071E3',
        targetAmount: 1200,
        currentAmount: 780,
        targetMonth: shiftMonthKey(curMonth, 5),
        notes: 'Voos + estadia São Miguel',
      },
      {
        id: 'goal-2',
        name: 'Fundo de Emergência',
        icon: 'Shield',
        color: '#10B981',
        targetAmount: 4000,
        currentAmount: 2650,
        targetMonth: null,
        notes: '6 meses de despesas base',
      },
      {
        id: 'goal-3',
        name: 'MacBook Air',
        icon: 'Laptop',
        color: '#6366F1',
        targetAmount: 1300,
        currentAmount: 520,
        targetMonth: shiftMonthKey(curMonth, 8),
        notes: 'Upgrade de trabalho',
      },
    ];

    this.splits = [
      {
        id: 'split-1',
        direction: 'owed_to_me',
        personName: 'Pedro',
        reason: 'Jantar de sexta',
        amount: 18.5,
        status: 'open',
        settledAt: null,
        notes: 'Acertar por MB WAY',
        createdAt: isoDateTimeOffset(-2),
      },
    ];

    this.calendarEvents = [
      {
        id: 'ev-1',
        title: 'Frequência de Algoritmos',
        kind: 'uni_freq',
        date: isoDateOffset(4),
        time: '10:00',
        location: 'Anfiteatro B1',
        course: 'Algoritmos e Estruturas',
        weightPct: 35,
        studyStatus: 'reviewing',
        color: '#6366F1',
        notes: 'Rever grafos e programação dinâmica',
        completed: false,
      },
      {
        id: 'ev-2',
        title: 'Entrega Projeto Web',
        kind: 'uni_delivery',
        date: isoDateOffset(9),
        time: '23:59',
        location: 'Moodle',
        course: 'Desenvolvimento Web',
        weightPct: 25,
        studyStatus: 'todo',
        color: '#0071E3',
        notes: 'Finalizar testes e relatório',
        completed: false,
      },
      {
        id: 'ev-3',
        title: 'Consulta Dentista',
        kind: 'health_consult',
        date: isoDateOffset(6),
        time: '15:30',
        location: 'Clínica Central',
        course: '',
        weightPct: null,
        studyStatus: 'done',
        color: '#10B981',
        notes: 'Check-up semestral',
        completed: false,
      },
    ];

    this.tasks = [
      {
        id: 'task-1',
        title: 'Rever exercícios de Grafos',
        bucket: 'today',
        priority: 'high',
        dueDate: isoDateOffset(1),
        tag: 'Uni',
        completed: false,
        completedAt: null,
        subtasks: [
          { id: 'st-1', title: 'Dijkstra e BFS', done: true },
          { id: 'st-2', title: 'Árvores de cobertura mínima', done: false },
        ],
        notes: '',
      },
      {
        id: 'task-2',
        title: 'Confirmar faturas no e-Fatura',
        bucket: 'today',
        priority: 'medium',
        dueDate: isoDateOffset(2),
        tag: 'Finanças',
        completed: false,
        completedAt: null,
        subtasks: [],
        notes: '',
      },
      {
        id: 'task-3',
        title: 'Marcar revisão anual do carro',
        bucket: 'week',
        priority: 'medium',
        dueDate: isoDateOffset(7),
        tag: 'Pessoal',
        completed: false,
        completedAt: null,
        subtasks: [],
        notes: '',
      },
      {
        id: 'task-4',
        title: 'Treino de força 45 min',
        bucket: 'today',
        priority: 'low',
        dueDate: isoDateOffset(0),
        tag: 'Saúde',
        completed: true,
        completedAt: isoDateTimeOffset(0, 8),
        subtasks: [],
        notes: '',
      },
    ];

    this.healthEntries = [
      {
        id: 'health-1',
        entryType: 'medication',
        title: 'Vitamina D3 2000 UI',
        date: null,
        dosage: '1 cápsula',
        schedule: 'Manhã (pequeno-almoço)',
        doctorOrPlace: '',
        active: true,
        takenDates: [isoDateOffset(-1), isoDateOffset(-2), isoDateOffset(-3)],
        cost: 12.5,
        notes: 'Tomar diariamente no inverno',
      },
      {
        id: 'health-2',
        entryType: 'consult',
        title: 'Análises de Rotina',
        date: isoDateOffset(-20),
        dosage: '',
        schedule: '',
        doctorOrPlace: 'Laboratório Germano de Sousa',
        active: false,
        takenDates: [],
        cost: 18.0,
        notes: 'Tudo dentro dos valores normais',
      },
    ];

    this.habits = [
      {
        id: 'hab-1',
        name: 'Treinar 45 min',
        icon: 'Dumbbell',
        color: '#10B981',
        targetPerWeek: 4,
        completedDates: buildPastHabitDates(18, 4),
        sortOrder: 0,
      },
      {
        id: 'hab-2',
        name: 'Ler 20 minutos',
        icon: 'GraduationCap',
        color: '#6366F1',
        targetPerWeek: 7,
        completedDates: buildPastHabitDates(24, 6),
        sortOrder: 1,
      },
      {
        id: 'hab-3',
        name: 'Beber 2L de água',
        icon: 'Droplets',
        color: '#0071E3',
        targetPerWeek: 7,
        completedDates: buildPastHabitDates(30, 8),
        sortOrder: 2,
      },
    ];

    this.documents = [
      {
        id: 'doc-1',
        title: 'Cartão de Cidadão',
        docType: 'id_card',
        expiryDate: isoDateOffset(420),
        referenceCode: '12345678 9 ZX0',
        provider: 'IRN',
        notes: 'Renovar 6 meses antes',
      },
      {
        id: 'doc-2',
        title: 'Garantia Portátil',
        docType: 'warranty',
        expiryDate: isoDateOffset(22),
        referenceCode: 'FAT-2024-8841',
        provider: 'Worten',
        notes: 'Garantia legal 3 anos',
      },
    ];

    this.notes = [
      {
        id: 'note-1',
        kind: 'note',
        title: 'Ideias para o fim de semana',
        content: 'Caminhada na serra de manhã, almoçar fora e organizar o orçamento do próximo mês.',
        url: '',
        tag: 'Pessoal',
        color: '#0071E3',
        pinned: true,
        updatedAt: isoDateTimeOffset(-1),
      },
      {
        id: 'note-2',
        kind: 'link',
        title: 'Portal e-Fatura',
        content: 'Validar faturas pendentes de saúde e despesas gerais.',
        url: 'https://faturas.portaldasfinancas.gov.pt/',
        tag: 'Finanças',
        color: '#10B981',
        pinned: false,
        updatedAt: isoDateTimeOffset(-5),
      },
    ];

    this.shoppingItems = [
      {
        id: 'shop-1',
        listKind: 'groceries',
        title: 'Café em grão',
        quantity: '500g',
        estimatedPrice: 7.5,
        url: '',
        category: 'Mercearia',
        priority: 'medium',
        checked: false,
        notes: '',
      },
      {
        id: 'shop-2',
        listKind: 'groceries',
        title: 'Fruta da época',
        quantity: '2 kg',
        estimatedPrice: 5.0,
        url: '',
        category: 'Frescos',
        priority: 'low',
        checked: true,
        notes: '',
      },
      {
        id: 'shop-3',
        listKind: 'wishlist',
        title: 'AirPods Pro 2',
        quantity: '1',
        estimatedPrice: 249,
        url: 'https://www.apple.com/pt/',
        category: 'Tech',
        priority: 'high',
        checked: false,
        notes: 'Esperar campanha de desconto',
      },
    ];
  }

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}-${this.idCounter}`;
  }

  private emit(channel: string): void {
    const subs = this.listeners.get(channel);
    if (!subs) return;
    subs.forEach((fn) => fn());
  }

  private sub(channel: string, emitInitial: () => void): UnsubscribeFn {
    let set = this.listeners.get(channel);
    if (!set) {
      set = new Set();
      this.listeners.set(channel, set);
    }
    set.add(emitInitial);
    emitInitial();
    return () => {
      set?.delete(emitInitial);
    };
  }

  subscribeUserHouseholds(_user: AppUser, onUpdate: (data: { active: Household | null }) => void): UnsubscribeFn {
    return this.sub('household', () => onUpdate({ active: { ...this.household } }));
  }

  async createHousehold(name: string, user: AppUser): Promise<string> {
    const cleanName = name.trim() || 'Prism';
    const cleanDisplay = user.displayName.trim() || 'User';
    this.household = {
      ...this.household,
      name: cleanName,
      members: {
        ...this.household.members,
        [user.uid]: {
          displayName: cleanDisplay,
          email: user.email,
          role: 'owner',
          joinedAt: this.household.members[user.uid]?.joinedAt ?? new Date().toISOString(),
        },
      },
    };
    this.emit('household');
    return this.household.id;
  }

  async updateHousehold(
    _householdId: string,
    patch: {
      name?: string;
      monthlyBudget?: number | null;
      invitedEmails?: string[];
      memberDisplayName?: { uid: string; displayName: string };
    }
  ): Promise<void> {
    const next: Household = {
      ...this.household,
      members: { ...this.household.members },
    };
    if (patch.name !== undefined) next.name = patch.name.trim();
    if (patch.monthlyBudget !== undefined) next.monthlyBudget = patch.monthlyBudget;
    if (patch.memberDisplayName) {
      const m = next.members[patch.memberDisplayName.uid];
      if (m) {
        next.members[patch.memberDisplayName.uid] = {
          ...m,
          displayName: patch.memberDisplayName.displayName.trim(),
        };
      }
    }
    this.household = next;
    this.emit('household');
  }

  subscribeCategories(_h: string, onUpdate: (categories: Category[]) => void): UnsubscribeFn {
    return this.sub('categories', () => onUpdate([...this.categories]));
  }
  async saveCategory(_h: string, category: Omit<Category, 'id'>, id?: string): Promise<string> {
    const cid = id ?? this.nextId('cat');
    this.categories = id
      ? this.categories.map((c) => (c.id === id ? { ...category, id: cid } : c))
      : [...this.categories, { ...category, id: cid }];
    this.emit('categories');
    return cid;
  }
  async deleteCategory(_h: string, categoryId: string): Promise<void> {
    this.categories = this.categories.filter((c) => c.id !== categoryId);
    this.emit('categories');
  }

  subscribeBills(_h: string, _s: SpaceScope, onUpdate: (bills: Bill[]) => void): UnsubscribeFn {
    return this.sub('bills', () => onUpdate([...this.bills]));
  }
  async saveBill(_h: string, _s: SpaceScope, bill: Omit<Bill, 'id'>, id?: string): Promise<string> {
    const bid = id ?? this.nextId('bill');
    this.bills = id
      ? this.bills.map((b) => (b.id === id ? { ...bill, id: bid } : b))
      : [...this.bills, { ...bill, id: bid }];
    this.emit('bills');
    return bid;
  }
  async deleteBill(_h: string, _s: SpaceScope, billId: string): Promise<void> {
    this.bills = this.bills.filter((b) => b.id !== billId);
    this.emit('bills');
  }

  subscribeMonthPayments(
    _h: string,
    _s: SpaceScope,
    monthKey: string,
    onUpdate: (payments: Payment[]) => void
  ): UnsubscribeFn {
    return this.sub('payments', () =>
      onUpdate(this.payments.filter((p) => p.monthKey === monthKey))
    );
  }
  async getYearPayments(_h: string, _s: SpaceScope, year: number): Promise<Payment[]> {
    return this.payments.filter((p) => p.monthKey.startsWith(`${year}-`));
  }
  async getBillPaymentHistory(_h: string, _s: SpaceScope, billId: string): Promise<Payment[]> {
    return this.payments.filter((p) => p.billId === billId);
  }
  async markBillPaid(_h: string, _s: SpaceScope, input: MarkPaidInput): Promise<Payment> {
    const pid = `${input.monthKey}_${input.bill.id}`;
    const payment: Payment = {
      id: pid,
      billId: input.bill.id,
      billNameSnapshot: input.bill.name,
      categoryIdSnapshot: input.bill.categoryId,
      monthKey: input.monthKey,
      status: 'paid',
      expectedAmount: input.bill.amount,
      amountPaid: input.amountPaid,
      paidAt: (input.paidAt ?? new Date()).toISOString(),
      paidByUid: input.user.uid,
      paidByName: input.user.displayName,
      notes: input.notes ?? '',
      receipt: input.existingPayment?.receipt ?? null,
      accountId: input.accountId ?? input.bill.accountId ?? null,
    };
    this.payments = [...this.payments.filter((p) => p.id !== pid), payment];
    if (payment.accountId) {
      await this.adjustBankAccountBalance(_h, payment.accountId, -input.amountPaid);
    }
    this.emit('payments');
    return payment;
  }
  async markBillPending(
    _h: string,
    _s: SpaceScope,
    bill: Bill,
    monthKey: string,
    existingPayment: Payment | null
  ): Promise<void> {
    const pid = `${monthKey}_${bill.id}`;
    this.payments = this.payments.filter((p) => p.id !== pid);
    if (existingPayment?.accountId) {
      await this.adjustBankAccountBalance(_h, existingPayment.accountId, existingPayment.amountPaid);
    }
    this.emit('payments');
  }
  async deletePaymentRecord(_h: string, _s: SpaceScope, payment: Payment): Promise<void> {
    this.payments = this.payments.filter((p) => p.id !== payment.id);
    this.emit('payments');
  }

  async uploadReceipt(): Promise<ReceiptMeta> {
    throw new Error('Upload de comprovativos está disponível na versão ligada ao Firebase.');
  }
  async getReceiptPayload(): Promise<StoredReceiptData | null> {
    return null;
  }
  async deleteReceipt(): Promise<void> {}

  subscribeQuickTemplates(_h: string, onUpdate: (templates: QuickTemplate[]) => void): UnsubscribeFn {
    return this.sub('quickTemplates', () =>
      onUpdate([...this.quickTemplates].sort((a, b) => a.sortOrder - b.sortOrder))
    );
  }
  async saveQuickTemplate(_h: string, tpl: Omit<QuickTemplate, 'id'>, id?: string): Promise<string> {
    const tid = id ?? this.nextId('qt');
    this.quickTemplates = id
      ? this.quickTemplates.map((t) => (t.id === id ? { ...tpl, id: tid } : t))
      : [...this.quickTemplates, { ...tpl, id: tid }];
    this.emit('quickTemplates');
    return tid;
  }
  async deleteQuickTemplate(_h: string, templateId: string): Promise<void> {
    this.quickTemplates = this.quickTemplates.filter((t) => t.id !== templateId);
    this.emit('quickTemplates');
  }
  async seedDefaultQuickTemplates(): Promise<void> {}

  subscribeMonthQuickExpenses(
    _h: string,
    monthKey: string,
    onUpdate: (expenses: QuickExpense[]) => void
  ): UnsubscribeFn {
    return this.sub('quickExpenses', () =>
      onUpdate(
        this.quickExpenses
          .filter((e) => e.monthKey === monthKey)
          .sort((a, b) => b.spentAt.localeCompare(a.spentAt))
      )
    );
  }
  async getYearQuickExpenses(_h: string, year: number): Promise<QuickExpense[]> {
    return this.quickExpenses.filter((e) => e.monthKey.startsWith(`${year}-`));
  }
  async addQuickExpense(_h: string, input: AddQuickExpenseInput): Promise<string> {
    const id = this.nextId('qe');
    const row: QuickExpense = {
      id,
      templateId: input.templateId,
      name: input.name,
      icon: input.icon,
      color: input.color,
      categoryId: input.categoryId,
      amount: input.amount,
      monthKey: input.monthKey,
      spentAt: (input.spentAt ?? new Date()).toISOString(),
      notes: input.notes ?? '',
      accountId: input.accountId ?? null,
    };
    this.quickExpenses = [row, ...this.quickExpenses];
    if (row.accountId) {
      await this.adjustBankAccountBalance(_h, row.accountId, -row.amount);
    }
    this.emit('quickExpenses');
    return id;
  }
  async deleteQuickExpense(_h: string, expenseId: string): Promise<void> {
    const found = this.quickExpenses.find((e) => e.id === expenseId);
    this.quickExpenses = this.quickExpenses.filter((e) => e.id !== expenseId);
    if (found?.accountId) {
      await this.adjustBankAccountBalance(_h, found.accountId, found.amount);
    }
    this.emit('quickExpenses');
  }

  subscribeSavingsGoals(_h: string, onUpdate: (goals: SavingsGoal[]) => void): UnsubscribeFn {
    return this.sub('savingsGoals', () => onUpdate([...this.savingsGoals]));
  }
  async saveSavingsGoal(_h: string, goal: Omit<SavingsGoal, 'id'>, id?: string): Promise<string> {
    const gid = id ?? this.nextId('goal');
    this.savingsGoals = id
      ? this.savingsGoals.map((g) => (g.id === id ? { ...goal, id: gid } : g))
      : [...this.savingsGoals, { ...goal, id: gid }];
    this.emit('savingsGoals');
    return gid;
  }
  async deleteSavingsGoal(_h: string, goalId: string): Promise<void> {
    this.savingsGoals = this.savingsGoals.filter((g) => g.id !== goalId);
    this.emit('savingsGoals');
  }

  subscribeIncomes(_h: string, onUpdate: (incomes: IncomeEntry[]) => void): UnsubscribeFn {
    return this.sub('incomes', () => onUpdate([...this.incomes]));
  }
  async saveIncome(
    _h: string,
    income: Omit<IncomeEntry, 'id'>,
    id?: string,
    options?: { applyToAccount?: boolean }
  ): Promise<string> {
    const iid = id ?? this.nextId('inc');
    this.incomes = id
      ? this.incomes.map((i) => (i.id === id ? { ...income, id: iid } : i))
      : [...this.incomes, { ...income, id: iid }];
    if (options?.applyToAccount && income.accountId) {
      await this.adjustBankAccountBalance(_h, income.accountId, income.amount);
    }
    this.emit('incomes');
    return iid;
  }
  async deleteIncome(
    _h: string,
    incomeId: string,
    options?: { reverseAccount?: { accountId: string; amount: number } }
  ): Promise<void> {
    this.incomes = this.incomes.filter((i) => i.id !== incomeId);
    if (options?.reverseAccount) {
      await this.adjustBankAccountBalance(
        _h,
        options.reverseAccount.accountId,
        -options.reverseAccount.amount
      );
    }
    this.emit('incomes');
  }

  subscribeSplits(_h: string, onUpdate: (splits: SplitDebt[]) => void): UnsubscribeFn {
    return this.sub('splits', () => onUpdate([...this.splits]));
  }
  async saveSplit(_h: string, split: Omit<SplitDebt, 'id' | 'createdAt'>, id?: string): Promise<string> {
    const sid = id ?? this.nextId('split');
    const createdAt = new Date().toISOString();
    this.splits = id
      ? this.splits.map((s) => (s.id === id ? { ...split, id: sid, createdAt: s.createdAt } : s))
      : [{ ...split, id: sid, createdAt }, ...this.splits];
    this.emit('splits');
    return sid;
  }
  async setSplitStatus(_h: string, split: SplitDebt, nextStatus: SplitStatus): Promise<void> {
    this.splits = this.splits.map((s) => (s.id === split.id ? { ...s, status: nextStatus } : s));
    this.emit('splits');
  }
  async deleteSplit(_h: string, splitId: string): Promise<void> {
    this.splits = this.splits.filter((s) => s.id !== splitId);
    this.emit('splits');
  }

  subscribeBankAccounts(_h: string, onUpdate: (accounts: BankAccount[]) => void): UnsubscribeFn {
    return this.sub('bankAccounts', () =>
      onUpdate([...this.bankAccounts].sort((a, b) => a.sortOrder - b.sortOrder))
    );
  }
  async saveBankAccount(_h: string, account: Omit<BankAccount, 'id'>, id?: string): Promise<string> {
    const aid = id ?? this.nextId('acc');
    this.bankAccounts = id
      ? this.bankAccounts.map((a) => (a.id === id ? { ...account, id: aid } : a))
      : [...this.bankAccounts, { ...account, id: aid }];
    this.emit('bankAccounts');
    return aid;
  }
  async deleteBankAccount(_h: string, accountId: string): Promise<void> {
    this.bankAccounts = this.bankAccounts.filter((a) => a.id !== accountId);
    this.emit('bankAccounts');
  }
  async seedDefaultBankAccounts(): Promise<void> {}
  async adjustBankAccountBalance(_h: string, accountId: string, delta: number): Promise<void> {
    this.bankAccounts = this.bankAccounts.map((a) =>
      a.id === accountId ? { ...a, balance: Math.round((a.balance + delta) * 100) / 100 } : a
    );
    this.emit('bankAccounts');
  }
  async transferBetweenAccounts(
    _h: string,
    fromAccountId: string,
    toAccountId: string,
    amount: number
  ): Promise<void> {
    await this.adjustBankAccountBalance(_h, fromAccountId, -amount);
    await this.adjustBankAccountBalance(_h, toAccountId, amount);
  }

  subscribeCalendarEvents(_h: string, onUpdate: (events: CalendarEvent[]) => void): UnsubscribeFn {
    return this.sub('calendarEvents', () => onUpdate([...this.calendarEvents]));
  }
  async saveCalendarEvent(_h: string, event: Omit<CalendarEvent, 'id'>, id?: string): Promise<string> {
    const eid = id ?? this.nextId('ev');
    this.calendarEvents = id
      ? this.calendarEvents.map((e) => (e.id === id ? { ...event, id: eid } : e))
      : [...this.calendarEvents, { ...event, id: eid }];
    this.emit('calendarEvents');
    return eid;
  }
  async deleteCalendarEvent(_h: string, eventId: string): Promise<void> {
    this.calendarEvents = this.calendarEvents.filter((e) => e.id !== eventId);
    this.emit('calendarEvents');
  }

  subscribeTasks(_h: string, onUpdate: (tasks: TaskItem[]) => void): UnsubscribeFn {
    return this.sub('tasks', () => onUpdate([...this.tasks]));
  }
  async saveTask(_h: string, task: Omit<TaskItem, 'id'>, id?: string): Promise<string> {
    const tid = id ?? this.nextId('task');
    this.tasks = id
      ? this.tasks.map((t) => (t.id === id ? { ...task, id: tid } : t))
      : [{ ...task, id: tid }, ...this.tasks];
    this.emit('tasks');
    return tid;
  }
  async deleteTask(_h: string, taskId: string): Promise<void> {
    this.tasks = this.tasks.filter((t) => t.id !== taskId);
    this.emit('tasks');
  }

  subscribeHealthEntries(_h: string, onUpdate: (entries: HealthEntry[]) => void): UnsubscribeFn {
    return this.sub('healthEntries', () => onUpdate([...this.healthEntries]));
  }
  async saveHealthEntry(_h: string, entry: Omit<HealthEntry, 'id'>, id?: string): Promise<string> {
    const hid = id ?? this.nextId('health');
    this.healthEntries = id
      ? this.healthEntries.map((h) => (h.id === id ? { ...entry, id: hid } : h))
      : [{ ...entry, id: hid }, ...this.healthEntries];
    this.emit('healthEntries');
    return hid;
  }
  async deleteHealthEntry(_h: string, entryId: string): Promise<void> {
    this.healthEntries = this.healthEntries.filter((h) => h.id !== entryId);
    this.emit('healthEntries');
  }

  subscribeHabits(_h: string, onUpdate: (habits: HabitItem[]) => void): UnsubscribeFn {
    return this.sub('habits', () => onUpdate([...this.habits]));
  }
  async saveHabit(_h: string, habit: Omit<HabitItem, 'id'>, id?: string): Promise<string> {
    const hid = id ?? this.nextId('hab');
    this.habits = id
      ? this.habits.map((h) => (h.id === id ? { ...habit, id: hid } : h))
      : [...this.habits, { ...habit, id: hid }];
    this.emit('habits');
    return hid;
  }
  async deleteHabit(_h: string, habitId: string): Promise<void> {
    this.habits = this.habits.filter((h) => h.id !== habitId);
    this.emit('habits');
  }

  subscribeNotes(_h: string, onUpdate: (notes: NoteItem[]) => void): UnsubscribeFn {
    return this.sub('notes', () => onUpdate([...this.notes]));
  }
  async saveNote(_h: string, note: Omit<NoteItem, 'id' | 'updatedAt'>, id?: string): Promise<string> {
    const nid = id ?? this.nextId('note');
    const updatedAt = new Date().toISOString();
    this.notes = id
      ? this.notes.map((n) => (n.id === id ? { ...note, id: nid, updatedAt } : n))
      : [{ ...note, id: nid, updatedAt }, ...this.notes];
    this.emit('notes');
    return nid;
  }
  async deleteNote(_h: string, noteId: string): Promise<void> {
    this.notes = this.notes.filter((n) => n.id !== noteId);
    this.emit('notes');
  }

  subscribeDocuments(_h: string, onUpdate: (docs: DocumentItem[]) => void): UnsubscribeFn {
    return this.sub('documents', () => onUpdate([...this.documents]));
  }
  async saveDocument(_h: string, docItem: Omit<DocumentItem, 'id'>, id?: string): Promise<string> {
    const did = id ?? this.nextId('doc');
    this.documents = id
      ? this.documents.map((d) => (d.id === id ? { ...docItem, id: did } : d))
      : [...this.documents, { ...docItem, id: did }];
    this.emit('documents');
    return did;
  }
  async deleteDocument(_h: string, docId: string): Promise<void> {
    this.documents = this.documents.filter((d) => d.id !== docId);
    this.emit('documents');
  }

  subscribeShoppingItems(_h: string, onUpdate: (items: ShoppingItem[]) => void): UnsubscribeFn {
    return this.sub('shoppingItems', () => onUpdate([...this.shoppingItems]));
  }
  async saveShoppingItem(_h: string, item: Omit<ShoppingItem, 'id'>, id?: string): Promise<string> {
    const sid = id ?? this.nextId('shop');
    this.shoppingItems = id
      ? this.shoppingItems.map((s) => (s.id === id ? { ...item, id: sid } : s))
      : [{ ...item, id: sid }, ...this.shoppingItems];
    this.emit('shoppingItems');
    return sid;
  }
  async deleteShoppingItem(_h: string, itemId: string): Promise<void> {
    this.shoppingItems = this.shoppingItems.filter((s) => s.id !== itemId);
    this.emit('shoppingItems');
  }

  subscribeInvestments(_h: string, onUpdate: (holdings: InvestmentHolding[]) => void): UnsubscribeFn {
    return this.sub('investments', () => onUpdate([...this.investments]));
  }
  async saveInvestment(_h: string, holding: Omit<InvestmentHolding, 'id'>, id?: string): Promise<string> {
    const iid = id ?? this.nextId('inv');
    this.investments = id
      ? this.investments.map((x) => (x.id === id ? { ...holding, id: iid } : x))
      : [{ ...holding, id: iid }, ...this.investments];
    this.emit('investments');
    return iid;
  }
  async deleteInvestment(_h: string, holdingId: string): Promise<void> {
    this.investments = this.investments.filter((x) => x.id !== holdingId);
    this.emit('investments');
  }
}

export function createDemoRepository(): DataRepository {
  return new DemoRepository();
}
