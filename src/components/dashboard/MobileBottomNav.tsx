import { CalendarDays, CheckSquare, HeartPulse, Wallet } from 'lucide-react';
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
  label: string;
  Icon: typeof Wallet;
}> = [
  { id: 'finance', label: 'Finanças', Icon: Wallet },
  { id: 'agenda', label: 'Agenda', Icon: CalendarDays },
  { id: 'routine', label: 'Rotina', Icon: CheckSquare },
  { id: 'wellness', label: 'Saúde & Notas', Icon: HeartPulse },
];

export function MobileBottomNav({
  hubSection,
  onChangeHub,
  agendaBadgeCount,
  routineBadgeCount,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Navegação principal"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 apple-glass border-t border-black/[0.08] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-16 px-1.5">
        {ITEMS.map(({ id, label, Icon }) => {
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
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl my-1 transition-colors cursor-pointer ${
                active ? 'text-[#0071E3]' : 'text-[#6E6E73]'
              }`}
            >
              <div
                className={`relative w-11 h-7 rounded-full flex items-center justify-center transition-colors ${
                  active ? 'bg-[#0071E3]/12' : ''
                }`}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.4 : 1.9} />
                {badge > 0 && (
                  <span className="absolute -top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#0071E3] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums">
                    {badge}
                  </span>
                )}
              </div>
              <span className={`text-[10.5px] leading-none ${active ? 'font-semibold' : 'font-medium'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
