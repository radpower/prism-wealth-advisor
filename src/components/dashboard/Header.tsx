import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  Calculator,
  CalendarDays,
  CheckSquare,
  Eye,
  EyeOff,
  FolderKanban,
  Globe,
  HeartPulse,
  Lock,
  LogOut,
  Mic,
  Monitor,
  Moon,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ThemePreference } from '../../lib/theme';
import type { HubSection } from '../../types';
import { AppLogo } from '../ui/AppLogo';
import { NotificationBell } from './NotificationBell';

interface HeaderProps {
  hubSection: HubSection;
  onChangeHub: (section: HubSection) => void;
  agendaBadgeCount: number;
  routineBadgeCount: number;
  pinEnabled: boolean;
  themePref: ThemePreference;
  onCycleTheme: () => void;
  onLockNow: () => void;
  onOpenNewBill: () => void;
  onOpenReceiveMoney: () => void;
  onOpenCategories: () => void;
  onOpenSecurity: () => void;
  onOpenSiriShortcuts: () => void;
  onOpenCommandPalette: () => void;
  onOpenCanIBuy: () => void;
  onOpenWrapped: () => void;
}

const HUB_ITEMS: Array<{
  id: HubSection;
  labelEn: string;
  labelPt: string;
  Icon: typeof Wallet;
}> = [
  { id: 'finance', labelEn: 'Finance', labelPt: 'Finanças', Icon: Wallet },
  { id: 'investments', labelEn: 'Investments', labelPt: 'Investir', Icon: TrendingUp },
  { id: 'agenda', labelEn: 'Agenda', labelPt: 'Agenda', Icon: CalendarDays },
  { id: 'routine', labelEn: 'Routine', labelPt: 'Rotina', Icon: CheckSquare },
  { id: 'wellness', labelEn: 'Health & Notes', labelPt: 'Saúde & Notas', Icon: HeartPulse },
];

export function Header({
  hubSection,
  onChangeHub,
  agendaBadgeCount,
  routineBadgeCount,
  pinEnabled,
  themePref,
  onCycleTheme,
  onLockNow,
  onOpenNewBill,
  onOpenReceiveMoney,
  onOpenCategories,
  onOpenSecurity,
  onOpenSiriShortcuts,
  onOpenCommandPalette,
  onOpenCanIBuy,
  onOpenWrapped,
}: HeaderProps) {
  const { user, privacyMode, togglePrivacyMode, lang, setLang, tx, logout, showToast } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const tabBtnRefs = useRef<Partial<Record<HubSection, HTMLButtonElement | null>>>({});
  const [pillRect, setPillRect] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const updatePill = () => {
      const btn = tabBtnRefs.current[hubSection];
      if (!btn) return;
      setPillRect({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true });
    };
    updatePill();
    const ro = new ResizeObserver(updatePill);
    if (navRef.current) ro.observe(navRef.current);
    window.addEventListener('resize', updatePill);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updatePill);
    };
  }, [hubSection, agendaBadgeCount, routineBadgeCount, lang]);

  const ThemeIcon = themePref === 'dark' ? Moon : themePref === 'light' ? Sun : Monitor;
  const themeLabel =
    themePref === 'dark'
      ? tx('Dark', 'Escuro')
      : themePref === 'light'
      ? tx('Light', 'Claro')
      : tx('Auto', 'Automático');

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const handleTogglePrivacy = () => {
    togglePrivacyMode();
    showToast(
      privacyMode
        ? tx('Values visible again.', 'Valores visíveis novamente.')
        : tx('Privacy Mode enabled — values hidden.', 'Modo Privacidade ativo — valores ocultos.'),
      'info'
    );
  };

  return (
    <header className="sticky top-0 z-30 apple-glass border-b border-black/[0.06]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Identidade limpa e sempre legível */}
        <button
          type="button"
          onClick={() => onChangeHub('finance')}
          className="flex items-center gap-2.5 shrink-0 text-left cursor-pointer"
        >
          <AppLogo size="sm" />
          <div className="flex flex-col">
            <h1 className="font-display text-[17px] font-bold tracking-[-0.025em] text-[#1D1D1F] leading-none whitespace-nowrap">
              Prism
            </h1>
            <span className="text-[11px] font-medium text-[#86868B] leading-tight mt-0.5 whitespace-nowrap">
              {user?.displayName ?? tx('Personal Hub', 'Centro Pessoal')}
            </span>
          </div>
        </button>

        {/* Abas Principais (Desktop) — Segmented Control com Sliding Spring Pill físico */}
        <nav
          ref={navRef}
          aria-label={tx('Main sections', 'Áreas principais')}
          className="hidden md:inline-flex relative items-center surface-pill-bar p-1 rounded-2xl"
        >
          {pillRect.ready && (
            <span
              aria-hidden="true"
              className="sliding-pill-indicator surface-pill-active absolute top-1 bottom-1 left-0 rounded-xl pointer-events-none"
              style={{
                transform: `translate3d(${pillRect.left}px, 0, 0)`,
                width: `${pillRect.width}px`,
              }}
            />
          )}

          {HUB_ITEMS.map(({ id, labelEn, labelPt, Icon }) => {
            const label = tx(labelEn, labelPt);
            const active = hubSection === id;
            const badge =
              id === 'agenda'
                ? agendaBadgeCount
                : id === 'routine'
                ? routineBadgeCount
                : 0;

            return (
              <button
                key={id}
                ref={(el) => {
                  tabBtnRefs.current[id] = el;
                }}
                type="button"
                onClick={() => onChangeHub(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative z-10 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" strokeWidth={active ? 2.3 : 2} />
                <span>{label}</span>
                {badge > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full tabular-nums font-bold ${
                      active
                        ? 'tint-blue'
                        : 'bg-black/[0.08] dark:bg-white/[0.1] text-[#6E6E73]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Barra de ações minimalista (apenas o essencial) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Pesquisa Global (Ctrl+K) */}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            title={tx('Search everything (Ctrl+K)', 'Pesquisar em tudo (Ctrl+K)')}
            aria-label={tx('Search (Ctrl+K)', 'Pesquisar (Ctrl+K)')}
            className="h-9 w-9 rounded-xl bg-white/80 hover:bg-white border border-black/[0.06] text-[#6E6E73] hover:text-[#1D1D1F] inline-flex items-center justify-center transition-all cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Centro de Alertas (Sininho) */}
          <NotificationBell onNavigateHub={onChangeHub} />

          {/* Modo Privacidade (👁️) */}
          <button
            type="button"
            onClick={handleTogglePrivacy}
            title={
              privacyMode
                ? tx('Show amounts (€)', 'Mostrar valores (€)')
                : tx('Privacy Mode (hide amounts)', 'Modo Privacidade (ocultar valores)')
            }
            aria-label={privacyMode ? tx('Show amounts', 'Mostrar valores') : tx('Hide amounts', 'Ocultar valores')}
            className={`h-9 w-9 rounded-xl border inline-flex items-center justify-center transition-colors cursor-pointer ${
              privacyMode
                ? 'bg-[#0071E3] border-[#0071E3] text-white'
                : 'bg-white/80 hover:bg-white border-black/[0.06] text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>

          {/* Ação rápida financeira (visível na aba Finanças em ecrãs maiores) */}
          {hubSection === 'finance' && (
            <button
              type="button"
              onClick={onOpenNewBill}
              className="hidden sm:inline-flex h-9 px-3.5 rounded-xl bg-gradient-to-b from-[#0A84FF] to-[#0066E0] hover:from-[#1E90FF] hover:to-[#0071E3] text-white text-[12.5px] font-semibold items-center gap-1.5 btn-shimmer transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span>{tx('Expense', 'Despesa')}</span>
            </button>
          )}

          {/* Menu organizado */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label={tx('Open tools and settings menu', 'Abrir menu de ferramentas e definições')}
              title={tx('Tools & Settings', 'Ferramentas e Definições')}
              className={`h-9 w-9 rounded-xl border inline-flex items-center justify-center transition-colors cursor-pointer ${
                menuOpen
                  ? 'bg-[#0071E3]/12 border-[#0071E3]/40 text-[#0071E3]'
                  : 'bg-white/80 hover:bg-white border-black/[0.06] text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              <Settings2 className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl apple-card border border-black/[0.08] shadow-2xl p-1.5 z-50 animate-slide-up origin-top-right">
                <div className="px-3 py-2 border-b border-black/[0.05] mb-1">
                  <p className="text-[12.5px] font-semibold text-[#1D1D1F] truncate">
                    {user?.displayName}
                  </p>
                  <p className="text-[11px] text-[#86868B] truncate">{user?.email}</p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenReceiveMoney();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl hover:bg-[#F5F5F7] text-[13px] font-medium text-[#1D1D1F] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                >
                  <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{tx('Receive / MB WAY', 'Receber / MB WAY')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenWrapped();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl hover:bg-[#F5F5F7] text-[13px] font-medium text-[#1D1D1F] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>{tx('Monthly Wrapped', 'Wrapped do Mês')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenCanIBuy();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl hover:bg-[#F5F5F7] text-[13px] font-medium text-[#1D1D1F] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                >
                  <Calculator className="w-4 h-4 text-[#0071E3] shrink-0" />
                  <span className="truncate">
                    {tx('“Can I Buy It?” Simulator', 'Simulador “Posso Comprar?”')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenCategories();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl hover:bg-[#F5F5F7] text-[13px] font-medium text-[#1D1D1F] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                >
                  <FolderKanban className="w-4 h-4 text-[#6E6E73] shrink-0" />
                  <span>{tx('Manage Categories', 'Gerir Categorias')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenSiriShortcuts();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl hover:bg-[#F5F5F7] text-[13px] font-medium text-[#1D1D1F] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                >
                  <Mic className="w-4 h-4 text-purple-500 shrink-0" />
                  <span>{tx('Siri & iPhone Shortcuts', 'Siri & Atalhos iPhone')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenSecurity();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl hover:bg-[#F5F5F7] text-[13px] font-medium text-[#1D1D1F] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{tx('Security, PIN & Backups', 'Segurança, PIN & Backup')}</span>
                </button>

                <div className="my-1 border-t border-black/[0.05]" />

                {/* Seletor de Idioma (English / Português PT-PT) */}
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2.5 text-[13px] font-medium text-[#1D1D1F]">
                    <Globe className="w-4 h-4 text-[#0071E3] shrink-0" />
                    <span>{tx('Language', 'Idioma')}</span>
                  </span>
                  <div
                    role="group"
                    aria-label={tx('Choose language', 'Escolher idioma')}
                    className="inline-flex surface-pill-bar p-0.5 rounded-lg text-[11px] font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (lang !== 'en') {
                          setLang('en');
                          showToast('Language set to English.', 'info');
                        }
                      }}
                      className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                        lang === 'en'
                          ? 'surface-pill-active text-[#1D1D1F] shadow-2xs'
                          : 'text-[#86868B] hover:text-[#1D1D1F]'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (lang !== 'pt') {
                          setLang('pt');
                          showToast('Idioma alterado para Português (PT-PT).', 'info');
                        }
                      }}
                      className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                        lang === 'pt'
                          ? 'surface-pill-active text-[#1D1D1F] shadow-2xs'
                          : 'text-[#86868B] hover:text-[#1D1D1F]'
                      }`}
                    >
                      PT
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onCycleTheme()}
                  className="w-full px-3 py-2.5 rounded-xl hover:bg-[#F5F5F7] text-[13px] font-medium text-[#1D1D1F] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <ThemeIcon className="w-4 h-4 text-[#6E6E73]" />
                    <span>{tx('Theme', 'Tema')}</span>
                  </span>
                  <span className="text-[11.5px] font-semibold text-[#86868B]">
                    {themeLabel}
                  </span>
                </button>

                {pinEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLockNow();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-[#F5F5F7] text-[13px] font-medium text-[#1D1D1F] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                  >
                    <Lock className="w-4 h-4 text-[#0071E3] shrink-0" />
                    <span>{tx('Lock now (PIN)', 'Bloquear agora (PIN)')}</span>
                  </button>
                )}

                <div className="my-1 border-t border-black/[0.05]" />

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void logout();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl hover:bg-red-50 text-[13px] font-medium text-red-600 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>{tx('Sign out', 'Terminar sessão')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
