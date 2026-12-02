import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  FileBadge2,
  GraduationCap,
  Pill,
  Receipt,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { buildMonthlyBillItems } from '../../lib/billing';
import { daysUntilDateKey, formatCountdownPt, todayDateKey } from '../../lib/dates';
import { formatEuro, getCurrentMonthKey } from '../../lib/format';
import type { HubSection } from '../../types';
import { EVENT_KIND_META } from '../agenda/CalendarEventModal';

interface NotificationBellProps {
  onNavigateHub: (section: HubSection) => void;
}

interface AlertItem {
  id: string;
  kind: 'bill' | 'uni' | 'med' | 'doc';
  title: string;
  subtitle: string;
  urgent: boolean;
  targetHub: HubSection;
}

export function NotificationBell({ onNavigateHub }: NotificationBellProps) {
  const { bills, payments, categories, tx } = useApp();
  const { calendarEvents, healthEntries, documents } = useHub();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const alerts = useMemo<AlertItem[]>(() => {
    const today = todayDateKey();
    const list: AlertItem[] = [];

    // 1. Contas a vencer nos próximos 2 dias (ou em atraso)
    const currentMonthItems = buildMonthlyBillItems(
      bills,
      payments,
      categories,
      getCurrentMonthKey()
    );
    for (const item of currentMonthItems) {
      if (item.isPaid) continue;
      if (item.daysUntilDue <= 2) {
        list.push({
          id: `bill-${item.bill.id}`,
          kind: 'bill',
          title: item.bill.name,
          subtitle: item.bill.isDirectDebit
            ? item.daysUntilDue < 0
              ? `Confirmar débito (${formatEuro(item.effectiveAmount)})`
              : item.daysUntilDue === 0
              ? `Debitada hoje · ${formatEuro(item.effectiveAmount)}`
              : `Debitada ${formatCountdownPt(item.daysUntilDue)} · ${formatEuro(
                  item.effectiveAmount
                )}`
            : item.daysUntilDue < 0
            ? `Em atraso (${formatEuro(item.effectiveAmount)})`
            : item.daysUntilDue === 0
            ? `Vence hoje · ${formatEuro(item.effectiveAmount)}`
            : `Vence ${formatCountdownPt(item.daysUntilDue)} · ${formatEuro(
                item.effectiveAmount
              )}`,
          urgent: item.daysUntilDue <= 0,
          targetHub: 'finance',
        });
      }
    }

    // 2. Frequências / Exames / Entregas nos próximos 3 dias
    for (const ev of calendarEvents) {
      if (ev.completed) continue;
      if (EVENT_KIND_META[ev.kind].group !== 'uni') continue;
      const diff = daysUntilDateKey(ev.date, today);
      if (diff >= 0 && diff <= 3) {
        list.push({
          id: `uni-${ev.id}`,
          kind: 'uni',
          title: ev.title,
          subtitle: `${EVENT_KIND_META[ev.kind].short} · ${formatCountdownPt(diff)}${
            ev.time ? ` às ${ev.time}` : ''
          }`,
          urgent: diff <= 1,
          targetHub: 'agenda',
        });
      }
    }

    // 3. Medicação ativa ainda por tomar hoje
    for (const med of healthEntries) {
      if (med.entryType !== 'medication' || !med.active) continue;
      if (!med.takenDates.includes(today)) {
        list.push({
          id: `med-${med.id}`,
          kind: 'med',
          title: med.title,
          subtitle: med.schedule ? `Por tomar hoje · ${med.schedule}` : 'Por tomar hoje',
          urgent: false,
          targetHub: 'wellness',
        });
      }
    }

    // 4. Documentos / Garantias a expirar em <= 30 dias
    for (const docItem of documents) {
      const diff = daysUntilDateKey(docItem.expiryDate, today);
      if (diff <= 30) {
        list.push({
          id: `doc-${docItem.id}`,
          kind: 'doc',
          title: docItem.title,
          subtitle:
            diff < 0
              ? `Expirou há ${Math.abs(diff)}d`
              : diff === 0
              ? 'Expira hoje!'
              : `Expira em ${diff} dias`,
          urgent: diff <= 7,
          targetHub: 'wellness',
        });
      }
    }

    return list.sort((a, b) => Number(b.urgent) - Number(a.urgent));
  }, [bills, payments, categories, calendarEvents, healthEntries, documents]);

  const hasUrgent = alerts.some((a) => a.urgent);

  const renderIcon = (kind: AlertItem['kind']) => {
    switch (kind) {
      case 'bill':
        return <Receipt className="w-4 h-4 text-amber-500" />;
      case 'uni':
        return <GraduationCap className="w-4 h-4 text-indigo-400" />;
      case 'med':
        return <Pill className="w-4 h-4 text-emerald-500" />;
      case 'doc':
        return <FileBadge2 className="w-4 h-4 text-pink-500" />;
    }
  };

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={tx(`Notifications (${alerts.length})`, `Notificações (${alerts.length})`)}
        title={tx('Alerts Center', 'Centro de Alertas')}
        className={`relative h-9 w-9 rounded-xl border inline-flex items-center justify-center transition-colors cursor-pointer ${
          open
            ? 'tint-blue'
            : 'bg-white/80 hover:bg-white border-black/[0.06] text-[#6E6E73] hover:text-[#1D1D1F]'
        }`}
      >
        <Bell className="w-4 h-4" />
        {alerts.length > 0 && (
          <span
            aria-hidden="true"
            className={`absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full text-[9.5px] font-bold text-white flex items-center justify-center tabular-nums shadow-xs ${
              hasUrgent ? 'bg-red-500' : 'bg-[#0071E3]'
            }`}
          >
            {alerts.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl surface-elevated shadow-2xl p-2 z-50 animate-slide-up origin-top-right">
          <div className="flex items-center justify-between px-2.5 py-2 border-b border-black/[0.06] dark:border-white/[0.08] mb-1.5">
            <span className="font-display text-[13.5px] font-bold text-[#1D1D1F]">
              {tx('Alerts Center', 'Centro de Alertas')}
            </span>
            <span className="text-[11px] font-semibold text-[#86868B] tabular-nums">
              {alerts.length} {alerts.length === 1 ? tx('alert', 'aviso') : tx('alerts', 'avisos')}
            </span>
          </div>

          {alerts.length === 0 ? (
            <div className="py-7 px-3 text-center space-y-1.5">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
              <p className="text-[13px] font-semibold text-[#1D1D1F]">
                {tx('All clear!', 'Tudo tranquilo!')}
              </p>
              <p className="text-[11.5px] text-[#86868B]">
                {tx(
                  'No urgent bills, upcoming exams or expiring documents.',
                  'Sem contas urgentes, avaliações em cima ou documentos a expirar.'
                )}
              </p>
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-1">
              {alerts.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onNavigateHub(a.targetHub);
                  }}
                  className="w-full p-2.5 rounded-xl surface-tile border-transparent text-left flex items-start gap-2.5 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg surface-panel flex items-center justify-center shrink-0 mt-0.5">
                    {renderIcon(a.kind)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-[#1D1D1F] truncate">{a.title}</p>
                    <p
                      className={`text-[11.5px] text-[#6E6E73] truncate ${
                        a.kind === 'bill' ? 'money-sensitive' : ''
                      }`}
                    >
                      {a.subtitle}
                    </p>
                  </div>
                  {a.urgent && (
                    <span className="w-2 h-2 rounded-full bg-red-500 shrink-0 mt-2" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
