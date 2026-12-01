import type { BankAccount, BankKey, Category, QuickTemplate } from '../types';

export const DEFAULT_BANK_ACCOUNTS: Array<Omit<BankAccount, 'id'>> = [
  {
    name: 'Novo Banco',
    bankKey: 'novobanco',
    balance: 0,
    colorFrom: '#007A53',
    colorTo: '#00422D',
    last4: '',
    sortOrder: 0,
  },
  {
    name: 'Caixa Geral',
    bankKey: 'cgd',
    balance: 0,
    colorFrom: '#005AA9',
    colorTo: '#002D5A',
    last4: '',
    sortOrder: 1,
  },
  {
    name: 'Revolut',
    bankKey: 'revolut',
    balance: 0,
    colorFrom: '#1C1C22',
    colorTo: '#353542',
    last4: '',
    sortOrder: 2,
  },
];

export const BANK_STYLE_PRESETS: Record<
  BankKey,
  { label: string; colorFrom: string; colorTo: string; badgeText: string }
> = {
  novobanco: {
    label: 'Novo Banco',
    colorFrom: '#007A53',
    colorTo: '#00422D',
    badgeText: 'NB',
  },
  cgd: {
    label: 'Caixa Geral (CGD)',
    colorFrom: '#005AA9',
    colorTo: '#002D5A',
    badgeText: 'CGD',
  },
  revolut: {
    label: 'Revolut',
    colorFrom: '#1C1C22',
    colorTo: '#353542',
    badgeText: 'REV',
  },
  millennium: {
    label: 'Millennium BCP',
    colorFrom: '#C41230',
    colorTo: '#7A0A1E',
    badgeText: 'BCP',
  },
  santander: {
    label: 'Santander',
    colorFrom: '#EC0000',
    colorTo: '#8F0000',
    badgeText: 'SAN',
  },
  activobank: {
    label: 'ActivoBank',
    colorFrom: '#0055A5',
    colorTo: '#0082C8',
    badgeText: 'AB',
  },
  moey: {
    label: 'moey!',
    colorFrom: '#00B8A9',
    colorTo: '#006E66',
    badgeText: 'moey',
  },
  cash: {
    label: 'Dinheiro / Carteira',
    colorFrom: '#475569',
    colorTo: '#1E293B',
    badgeText: '€',
  },
  other: {
    label: 'Outro Cartão',
    colorFrom: '#4F46E5',
    colorTo: '#312E81',
    badgeText: 'CARD',
  },
};

export const DEFAULT_CATEGORIES: Array<Omit<Category, 'id'>> = [
  { name: 'Casa & Energia', icon: 'Zap', color: '#F59E0B', sortOrder: 0, isDefault: true },
  { name: 'Telecomunicações', icon: 'Wifi', color: '#3B82F6', sortOrder: 1, isDefault: true },
  { name: 'Subscrições', icon: 'Tv', color: '#EC4899', sortOrder: 2, isDefault: true },
  { name: 'Carro', icon: 'Car', color: '#10B981', sortOrder: 3, isDefault: true },
  { name: 'Saúde & Farmácia', icon: 'Pill', color: '#06B6D4', sortOrder: 4, isDefault: true },
  { name: 'Seguros', icon: 'Shield', color: '#8B5CF6', sortOrder: 5, isDefault: true },
  { name: 'Impostos', icon: 'Landmark', color: '#EF4444', sortOrder: 6, isDefault: true },
  { name: 'Outros', icon: 'Tag', color: '#64748B', sortOrder: 7, isDefault: true },
];

export const DEFAULT_QUICK_TEMPLATES: Array<Omit<QuickTemplate, 'id'>> = [
  {
    name: 'Gasolina',
    icon: 'Fuel',
    color: '#10B981',
    categoryId: '',
    defaultAmount: 40,
    isVariable: true,
    monthlyLimit: 150,
    sortOrder: 0,
  },
  {
    name: 'Transportes / Uber',
    icon: 'Car',
    color: '#F97316',
    categoryId: '',
    defaultAmount: 5,
    isVariable: true,
    monthlyLimit: 60,
    sortOrder: 1,
  },
  {
    name: 'Café',
    icon: 'Coffee',
    color: '#8B5CF6',
    categoryId: '',
    defaultAmount: 1.2,
    isVariable: false,
    monthlyLimit: 30,
    sortOrder: 2,
  },
  {
    name: 'Supermercado',
    icon: 'ShoppingCart',
    color: '#3B82F6',
    categoryId: '',
    defaultAmount: 25,
    isVariable: true,
    monthlyLimit: 250,
    sortOrder: 3,
  },
  {
    name: 'Comer fora',
    icon: 'Utensils',
    color: '#EC4899',
    categoryId: '',
    defaultAmount: 15,
    isVariable: true,
    monthlyLimit: 120,
    sortOrder: 4,
  },
  {
    name: 'Farmácia',
    icon: 'Pill',
    color: '#06B6D4',
    categoryId: '',
    defaultAmount: 15,
    isVariable: true,
    monthlyLimit: 50,
    sortOrder: 5,
  },
];

export const AVAILABLE_CATEGORY_ICONS = [
  { key: 'Zap', label: 'Energia' },
  { key: 'Droplets', label: 'Água' },
  { key: 'Flame', label: 'Gás' },
  { key: 'Home', label: 'Casa' },
  { key: 'Wifi', label: 'Internet' },
  { key: 'Smartphone', label: 'Telemóvel' },
  { key: 'Car', label: 'Carro' },
  { key: 'Fuel', label: 'Gasolina' },
  { key: 'Cigarette', label: 'IQOS / Tabaco' },
  { key: 'Coffee', label: 'Café' },
  { key: 'Utensils', label: 'Comer fora' },
  { key: 'ShoppingCart', label: 'Supermercado' },
  { key: 'Shield', label: 'Seguro' },
  { key: 'Landmark', label: 'Imposto' },
  { key: 'HeartPulse', label: 'Saúde' },
  { key: 'Pill', label: 'Farmácia' },
  { key: 'GraduationCap', label: 'Educação' },
  { key: 'Tv', label: 'Subscrições' },
  { key: 'CreditCard', label: 'Banco' },
  { key: 'Dumbbell', label: 'Ginásio' },
  { key: 'Plane', label: 'Férias' },
  { key: 'Wrench', label: 'Manutenção' },
  { key: 'PiggyBank', label: 'Poupança' },
  { key: 'Laptop', label: 'Tecnologia' },
  { key: 'Gift', label: 'Presentes' },
  { key: 'Sparkles', label: 'Lazer' },
  { key: 'PawPrint', label: 'Animais' },
  { key: 'Tag', label: 'Outros' },
] as const;

export const AVAILABLE_GOAL_ICONS = [
  { key: 'PiggyBank', label: 'Poupança' },
  { key: 'Plane', label: 'Férias' },
  { key: 'Car', label: 'Carro' },
  { key: 'Wrench', label: 'Revisão' },
  { key: 'Laptop', label: 'Tech' },
  { key: 'Home', label: 'Casa' },
  { key: 'Shield', label: 'Emergência' },
  { key: 'Gift', label: 'Presentes' },
  { key: 'Sparkles', label: 'Objetivo' },
  { key: 'HeartPulse', label: 'Saúde' },
] as const;

export const AVAILABLE_CATEGORY_COLORS = [
  '#F59E0B', // Âmbar
  '#3B82F6', // Azul
  '#10B981', // Esmeralda
  '#8B5CF6', // Roxo
  '#EF4444', // Vermelho
  '#EC4899', // Rosa
  '#06B6D4', // Ciano
  '#F97316', // Laranja
  '#6366F1', // Índigo
  '#64748B', // Cinza Ardósia
];
