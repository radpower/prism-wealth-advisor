import { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Info,
  Landmark,
  Loader2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro, parseMonthKey } from '../../lib/format';
import {
  calculateIrsSummary,
  downloadIrsMilestonesCalendar,
  exportIrsDossierCsv,
  getIrsMilestones,
  loadIrsChecklist,
  saveIrsChecklist,
} from '../../lib/irs';
import type { Payment } from '../../types';
import { Modal } from '../ui/Modal';

interface IrsOrganizerModalProps {
  open: boolean;
  onClose: () => void;
}

export function IrsOrganizerModal({ open, onClose }: IrsOrganizerModalProps) {
  const {
    household,
    user,
    activeWriteScope,
    bills,
    selectedMonth,
    repo,
    showToast,
  } = useApp();

  const [taxYear, setTaxYear] = useState(() => parseMonthKey(selectedMonth).year);
  const [activeTab, setActiveTab] = useState<'deductions' | 'checklist'>('deductions');
  const [yearPayments, setYearPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (open) {
      setTaxYear(parseMonthKey(selectedMonth).year);
    }
  }, [open, selectedMonth]);

  useEffect(() => {
    if (!open || !user?.uid) return;
    setChecklist(loadIrsChecklist(user.uid, taxYear));
  }, [open, user?.uid, taxYear]);

  useEffect(() => {
    if (!open || !household?.id) return;
    let cancelled = false;
    setLoading(true);

    repo
      .getYearPayments(household.id, activeWriteScope, taxYear)
      .then((results) => {
        if (!cancelled) setYearPayments(results);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) showToast('Não foi possível carregar dados do IRS.', 'error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, household?.id, taxYear, activeWriteScope, repo, showToast]);

  const summary = useMemo(
    () => calculateIrsSummary(bills, yearPayments),
    [bills, yearPayments]
  );

  const milestones = useMemo(() => getIrsMilestones(taxYear), [taxYear]);

  if (!open || !household || !user) return null;

  const toggleMilestone = (id: string) => {
    const next = { ...checklist, [id]: !checklist[id] };
    setChecklist(next);
    saveIrsChecklist(user.uid, taxYear, next);
  };

  const completedCount = milestones.filter((m) => checklist[m.id]).length;

  const handleDownloadCalendar = () => {
    downloadIrsMilestonesCalendar(taxYear);
    showToast(`Prazos do IRS ${taxYear} descarregados (.ics) — abre para adicionar ao Calendário!`);
  };

  const handleExportDossier = () => {
    if (summary.eligiblePayments.length === 0) {
      showToast(
        'Ainda não há contas pagas com categoria IRS neste ano. Edita uma conta para escolher a dedução IRS.',
        'info'
      );
      return;
    }
    const count = exportIrsDossierCsv(taxYear, summary.eligiblePayments);
    showToast(`Dossiê IRS ${taxYear} exportado (${count} movimentos dedutíveis).`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Organizador de IRS & e-Fatura"
      subtitle={`Despesas de ${taxYear} · Declaração entregue na primavera de ${taxYear + 1}`}
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1 bg-[#F5F5F7] rounded-2xl p-1">
            <button
              type="button"
              onClick={() => setTaxYear((y) => y - 1)}
              aria-label="Ano fiscal anterior"
              className="w-8 h-8 rounded-xl hover:bg-white text-[#1D1D1F] flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-[15px] font-semibold tabular-nums text-[#1D1D1F]">
              IRS {taxYear}
            </span>
            <button
              type="button"
              onClick={() => setTaxYear((y) => y + 1)}
              aria-label="Ano fiscal seguinte"
              className="w-8 h-8 rounded-xl hover:bg-white text-[#1D1D1F] flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadCalendar}
              className="h-9 px-3 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>Prazos (.ics)</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleExportDossier}
              className="h-9 px-3 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>Dossiê CSV</span>
            </button>

            <a
              href="https://faturas.portaldasfinancas.gov.pt/"
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5"
            >
              <span>e-Fatura</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="inline-flex bg-black/[0.05] p-1 rounded-2xl w-full">
          <button
            type="button"
            onClick={() => setActiveTab('deductions')}
            className={`flex-1 py-2 rounded-xl text-[13.5px] font-medium transition-all cursor-pointer ${
              activeTab === 'deductions'
                ? 'bg-white text-[#1D1D1F] shadow-xs'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            Termómetro de Deduções
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('checklist')}
            className={`flex-1 py-2 rounded-xl text-[13.5px] font-medium transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'checklist'
                ? 'bg-white text-[#1D1D1F] shadow-xs'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            <span>Prazos & Checklist</span>
            <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-black/[0.06] tabular-nums">
              {completedCount}/{milestones.length}
            </span>
          </button>
        </div>

        {activeTab === 'deductions' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F5F5F7] p-4">
                <p className="text-[11.5px] font-medium uppercase tracking-wider text-[#86868B]">
                  Despesas Dedutíveis ({taxYear})
                </p>
                <p className="text-[22px] font-semibold tabular-nums money-sensitive text-[#1D1D1F] mt-0.5">
                  {formatEuro(summary.totalDeductibleSpent)}
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200/70 p-4">
                <p className="text-[11.5px] font-medium uppercase tracking-wider text-emerald-700">
                  Dedução Estimada
                </p>
                <p className="text-[22px] font-semibold tabular-nums money-sensitive text-emerald-700 mt-0.5">
                  {formatEuro(summary.totalEstimatedDeduction)}
                </p>
              </div>
            </div>

            {loading ? (
              <div className="py-12 flex items-center justify-center gap-2 text-[13px] text-[#6E6E73]">
                <Loader2 className="w-5 h-5 animate-spin text-[#0071E3]" />
                <span>A calcular deduções de {taxYear}...</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.categories.map((cat) => (
                  <div
                    key={cat.meta.id}
                    className="rounded-2xl bg-[#F5F5F7] p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[14px] font-semibold text-[#1D1D1F]">
                            {cat.meta.label}
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/[0.06] text-[#6E6E73]">
                            {cat.meta.rateLabel}
                          </span>
                          {cat.reachedCap && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" />
                              Teto atingido
                            </span>
                          )}
                        </div>
                        <p className="text-[11.5px] text-[#6E6E73] mt-0.5">{cat.meta.examples}</p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-[14px] font-semibold tabular-nums money-sensitive text-[#1D1D1F]">
                          {formatEuro(cat.cappedDeduction)}{' '}
                          <span className="text-[12px] font-normal text-[#86868B]">
                            / {formatEuro(cat.meta.capEur)}
                          </span>
                        </p>
                        <p className="text-[11.5px] text-[#6E6E73] tabular-nums">
                          {cat.paymentsCount > 0 ? (
                            <>
                              <span className="money-sensitive inline-block">
                                {formatEuro(cat.totalSpent)}
                              </span>{' '}
                              pago ({cat.paymentsCount}×)
                            </>
                          ) : (
                            'Sem contas associadas'
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-black/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${cat.percentOfCap}%`,
                          backgroundColor: cat.reachedCap ? '#28A745' : cat.meta.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl bg-[#F5F5F7] px-3.5 py-3 flex items-start gap-2.5 text-[12px] text-[#6E6E73] leading-relaxed">
              <Info className="w-4 h-4 text-[#0071E3] shrink-0 mt-0.5" />
              <span>
                Para alimentar estas barras automaticamente, edita qualquer conta (ex: EDP, MEO,
                Seguro de Saúde, Renda) e escolhe o campo <strong>Dedução IRS</strong>. Valores
                meramente indicativos — confirma sempre os valores finais no{' '}
                <strong>Portal das Finanças / e-Fatura</strong>.
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#0071E3]/[0.08] border border-[#0071E3]/20 px-4 py-3 flex items-center gap-2.5 text-[12.5px] text-[#1D1D1F]">
              <Landmark className="w-4 h-4 text-[#0071E3] shrink-0" />
              <span>
                Marca cada passo conforme fores tratando do IRS de <strong>{taxYear}</strong> (a
                checklist fica guardada neste dispositivo).
              </span>
            </div>

            <div className="space-y-2">
              {milestones.map((m) => {
                const done = Boolean(checklist[m.id]);
                return (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-3.5 border transition-colors ${
                      done
                        ? 'bg-emerald-50/70 border-emerald-200/70'
                        : 'bg-[#F5F5F7] border-transparent'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleMilestone(m.id)}
                        aria-label={`Marcar "${m.title}" como concluído`}
                        className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                          done
                            ? 'bg-[#28A745] text-white'
                            : 'border-2 border-black/20 hover:border-[#28A745]'
                        }`}
                      >
                        {done && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <p
                            className={`text-[14px] font-semibold ${
                              done
                                ? 'text-[#6E6E73] line-through decoration-black/20'
                                : 'text-[#1D1D1F]'
                            }`}
                          >
                            {m.title}
                          </p>
                          <span className="text-[11.5px] font-semibold px-2 py-0.5 rounded-full bg-white text-[#0071E3] border border-black/[0.06]">
                            {m.deadlineLabel}
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[#6E6E73] mt-1 leading-relaxed">
                          {m.description}
                        </p>
                        {m.linkUrl && (
                          <a
                            href={m.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0071E3] hover:underline mt-1.5"
                          >
                            <span>{m.linkLabel ?? 'Abrir'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
