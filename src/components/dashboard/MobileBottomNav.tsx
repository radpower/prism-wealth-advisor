import { CalendarDays, CheckSquare, HeartPulse, TrendingUp, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { HubSection } from '../../types';

export type AppTab = 'overview' | 'activity' | 'analytics' | 'savings' | 'splits';

interface MobileBottomNavProps {
  hubSection: HubSection;
  onChangeHub: (section: HubSection) => void;
  agendaBadgeCount: number;
  routineBadgeCount: number;
}

const ITEMS: Array<{
  id: HubSection;
  labelEn: string;
  labelPt: string;
  Icon: typeof Wallet;
}> = [
  { id: 'finance', labelEn: 'Finance', labelPt: 'Finanças', Icon: Wallet },
  { id: 'investments', labelEn: 'Invest', labelPt: 'Investir', Icon: TrendingUp },
  { id: 'agenda', labelEn: 'Agenda', labelPt: 'Agenda', Icon: CalendarDays },
  { id: 'routine', labelEn: 'Routine', labelPt: 'Rotina', Icon: CheckSquare },
  { id: 'wellness', labelEn: 'Health', labelPt: 'Saúde', Icon: HeartPulse },
];

export function MobileBottomNav({
  hubSection,
  onChangeHub,
  agendaBadgeCount,
  routineBadgeCount,
}: MobileBottomNavProps) {
  const { tx } = useApp();
  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pt-5 pb-[calc(env(safe-area-inset-bottom)+10px)] bg-gradient-to-t from-[var(--bg-canvas)] via-[var(--bg-canvas)]/80 to-transparent pointer-events-none">
      <nav
        aria-label={tx('Main navigation', 'Navegação principal')}
        className="pointer-events-auto liquid-dock max-w-md mx-auto rounded-[26px] p-1.5"
      >
        <div className="grid grid-cols-5 gap-0.5">
          {ITEMS.map(({ id, labelEn, labelPt, Icon }) => {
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
                type="button"
                onClick={() => onChangeHub(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2 rounded-[20px] transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0071E3]/14 dark:bg-[#0A84FF]/20 text-[#0071E3] dark:text-[#60A5FA] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                <div className="relative flex items-center justify-center">
                  <Icon
                    className={`w-[19px] h-[19px] transition-transform duration-200 ${
                      active ? 'scale-110' : ''
                    }`}
                    strokeWidth={active ? 2.4 : 1.9}
                  />
                  {badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#0071E3] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                      {badge}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] leading-tight truncate max-w-full px-1 ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
