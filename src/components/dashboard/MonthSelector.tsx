import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Landmark,
  Share2,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatMonthLabel, getCurrentMonthKey, shiftMonthKey } from '../../lib/format';

interface MonthSelectorProps {
  monthKey: string;
  onChange: (nextMonthKey: string) => void;
  onOpenAnnual: () => void;
  onOpenIrs: () => void;
  onOpenWrapped: () => void;
  onExportPdf: () => void;
  onExportMonthCsv: () => void;
  onExportCalendar: () => void;
  onShareWhatsApp: () => void;
}

export function MonthSelector({
  monthKey,
  onChange,
  onOpenAnnual,
  onOpenIrs,
  onOpenWrapped,
  onExportPdf,
  onExportMonthCsv,
  onExportCalendar,
  onShareWhatsApp,
}: MonthSelectorProps) {
  const { tx } = useApp();
  const currentMonth = getCurrentMonthKey();
  const isCurrent = monthKey === currentMonth;
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [exportOpen]);

  return (
    <div className="flex items-center justify-between gap-2.5 flex-wrap">
      <div className="flex items-center gap-2">
        <div className="inline-flex items-center gap-1 surface-elevated rounded-2xl p-1 shadow-xs">
          <button
            type="button"
            onClick={() => onChange(shiftMonthKey(monthKey, -1))}
            aria-label={tx('Previous month', 'Mês anterior')}
            className="w-9 h-9 rounded-xl surface-tile border-transparent text-[#1D1D1F] flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="px-3 sm:px-4 min-w-[148px] sm:min-w-[175px] text-center">
            <span className="font-display text-[15px] sm:text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F] select-none">
              {formatMonthLabel(monthKey)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onChange(shiftMonthKey(monthKey, 1))}
            aria-label={tx('Next month', 'Mês seguinte')}
            className="w-9 h-9 rounded-xl surface-tile border-transparent text-[#1D1D1F] flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {!isCurrent && (
          <button
            type="button"
            onClick={() => onChange(currentMonth)}
            className="h-11 px-3.5 rounded-2xl tint-blue text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer animate-fade-in"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tx('Current month', 'Mês atual')}</span>
            <span className="sm:hidden">{tx('Today', 'Hoje')}</span>
          </button>
        )}
      </div>

      {/* Hierarquia limpa (Lei de Hick): 2 análises principais + 1 popover Exportar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenAnnual}
          className="h-10 px-3.5 rounded-2xl surface-elevated hover:border-[#0071E3]/40 text-[13px] font-semibold text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <BarChart3 className="w-4 h-4 text-[#0071E3]" />
          <span>{tx('Annual View', 'Vista Anual')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenIrs}
          title={tx('Portuguese IRS, e-Fatura & tax deadlines', 'Organizador de IRS, e-Fatura e prazos das Finanças')}
          className="h-10 px-3.5 rounded-2xl surface-elevated hover:border-emerald-500/40 text-[13px] font-semibold text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Landmark className="w-4 h-4 text-emerald-500" />
          <span>IRS</span>
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            aria-expanded={exportOpen}
            aria-label={tx('Export report and calendar', 'Exportar relatório e calendário')}
            className={`h-10 px-3.5 rounded-2xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              exportOpen ? 'tint-blue' : 'surface-elevated text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">{tx('Export', 'Exportar')}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                exportOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {exportOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl surface-elevated shadow-2xl p-1.5 z-40 animate-slide-up origin-top-right">
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onOpenWrapped();
                }}
                className="w-full px-3 py-2.5 rounded-xl surface-tile border-transparent text-[13px] font-semibold text-[#1D1D1F] flex items-center gap-2.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>{tx('Monthly Wrapped', 'Wrapped do Mês')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onShareWhatsApp();
                }}
                className="w-full px-3 py-2.5 rounded-xl surface-tile border-transparent text-[13px] font-medium text-[#1D1D1F] flex items-center gap-2.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-emerald-500" />
                <span>{tx('WhatsApp Summary', 'Resumo WhatsApp')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExportCalendar();
                }}
                className="w-full px-3 py-2.5 rounded-xl surface-tile border-transparent text-[13px] font-medium text-[#1D1D1F] flex items-center gap-2.5 cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4 text-[#0071E3]" />
                <span>{tx('Reminders (.ics)', 'Lembretes (.ics)')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExportPdf();
                }}
                className="w-full px-3 py-2.5 rounded-xl surface-tile border-transparent text-[13px] font-semibold text-[#1D1D1F] flex items-center gap-2.5 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-red-500" />
                <span>{tx('Monthly Report (PDF)', 'Relatório Mensal (PDF)')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExportMonthCsv();
                }}
                className="w-full px-3 py-2.5 rounded-xl surface-tile border-transparent text-[13px] font-medium text-[#1D1D1F] flex items-center gap-2.5 cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#6E6E73]" />
                <span>{tx('CSV Sheet', 'Folha CSV')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
