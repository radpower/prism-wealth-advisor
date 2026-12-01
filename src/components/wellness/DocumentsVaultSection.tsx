import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Car,
  CreditCard,
  FileBadge2,
  IdCard,
  Plus,
  ShieldCheck,
  Sparkles,
  TrainFront,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { daysUntilDateKey, formatDateShortPt, todayDateKey } from '../../lib/dates';
import type { DocumentItem, DocumentItemType } from '../../types';
import { Modal } from '../ui/Modal';

const DOC_META: Record<
  DocumentItemType,
  { label: string; short: string; color: string; Icon: typeof IdCard }
> = {
  id_card: { label: 'Cartão de Cidadão', short: 'CC / BI', color: '#0071E3', Icon: IdCard },
  driving_license: {
    label: 'Carta de Condução',
    short: 'Carta',
    color: '#6366F1',
    Icon: CreditCard,
  },
  passport: { label: 'Passaporte', short: 'Passaporte', color: '#8B5CF6', Icon: FileBadge2 },
  transport_pass: {
    label: 'Passe Transportes',
    short: 'Passe',
    color: '#14B8A6',
    Icon: TrainFront,
  },
  car_insurance: { label: 'Seguro Automóvel', short: 'Seguro', color: '#10B981', Icon: ShieldCheck },
  car_inspection: { label: 'Inspeção (IPO)', short: 'Inspeção', color: '#F59E0B', Icon: Car },
  warranty: { label: 'Garantia Produto', short: 'Garantia', color: '#EC4899', Icon: ShieldCheck },
  other: { label: 'Outro Documento', short: 'Outro', color: '#64748B', Icon: FileBadge2 },
};

const QUICK_PRESETS: Array<{ title: string; docType: DocumentItemType; provider: string }> = [
  { title: 'Cartão de Cidadão', docType: 'id_card', provider: 'IRN' },
  { title: 'Carta de Condução', docType: 'driving_license', provider: 'IMT' },
  { title: 'Passe Navegante', docType: 'transport_pass', provider: 'TML' },
  { title: 'Garantia Portátil / PC', docType: 'warranty', provider: 'Worten / PCDiga' },
];

export function DocumentsVaultSection() {
  const { household, repo, showToast } = useApp();
  const { documents } = useHub();

  const today = todayDateKey();
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<DocumentItem | null>(null);

  const [docType, setDocType] = useState<DocumentItemType>('id_card');
  const [title, setTitle] = useState('');
  const [expiryDate, setExpiryDate] = useState(today);
  const [provider, setProvider] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const expiringSoonCount = useMemo(
    () => documents.filter((d) => daysUntilDateKey(d.expiryDate, today) <= 30).length,
    [documents, today]
  );

  const openModal = (
    existing: DocumentItem | null = null,
    preset?: { title: string; docType: DocumentItemType; provider: string }
  ) => {
    setEditTarget(existing);
    if (existing) {
      setDocType(existing.docType);
      setTitle(existing.title);
      setExpiryDate(existing.expiryDate);
      setProvider(existing.provider);
      setReferenceCode(existing.referenceCode);
      setNotes(existing.notes);
    } else if (preset) {
      setDocType(preset.docType);
      setTitle(preset.title);
      const nextYear = new Date();
      nextYear.setFullYear(nextYear.getFullYear() + 1);
      setExpiryDate(nextYear.toISOString().slice(0, 10));
      setProvider(preset.provider);
      setReferenceCode('');
      setNotes('');
    } else {
      setDocType('warranty');
      setTitle('');
      const nextYear = new Date();
      nextYear.setFullYear(nextYear.getFullYear() + 1);
      setExpiryDate(nextYear.toISOString().slice(0, 10));
      setProvider('');
      setReferenceCode('');
      setNotes('');
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!household || !title.trim()) return;
    setSaving(true);
    try {
      await repo.saveDocument(
        household.id,
        {
          title: title.trim(),
          docType,
          expiryDate,
          provider: provider.trim(),
          referenceCode: referenceCode.trim(),
          notes: notes.trim(),
        },
        editTarget?.id
      );
      showToast(editTarget ? 'Documento atualizado!' : 'Guardado no Cofre de Documentos!');
      setModalOpen(false);
    } catch (err) {
      console.error(err);
      showToast('Não foi possível guardar o documento.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: DocumentItem) => {
    if (!household) return;
    try {
      await repo.deleteDocument(household.id, item.id);
      showToast(`"${item.title}" removido.`, 'info');
    } catch {
      showToast('Erro ao apagar documento.', 'error');
    }
  };

  return (
    <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl tint-blue flex items-center justify-center">
            <FileBadge2 className="w-4.5 h-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-[17px] font-bold text-[#1D1D1F] leading-tight">
                Cofre de Documentos & Garantias
              </h3>
              {expiringSoonCount > 0 && (
                <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full tint-red inline-flex items-center gap-1 tabular-nums">
                  <AlertTriangle className="w-3 h-3" />
                  {expiringSoonCount} a expirar
                </span>
              )}
            </div>
            <p className="text-[12px] text-[#86868B]">
              CC, Carta, Passe, Seguro/IPO e garantias — avisa 30 dias antes e sincroniza com a Agenda.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openModal(null)}
          className="h-9 px-3.5 rounded-xl tint-blue text-[12.5px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" strokeWidth={2.4} />
          <span>Novo Documento</span>
        </button>
      </div>

      {documents.length === 0 ? (
        <div className="surface-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-[13px] text-[#6E6E73]">
            <Sparkles className="w-4 h-4 text-[#0071E3] shrink-0" />
            <span>Adiciona em 1 toque os teus documentos importantes ou garantias:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_PRESETS.map((p) => (
              <button
                key={p.title}
                type="button"
                onClick={() => openModal(null, p)}
                className="px-3 py-2 rounded-xl surface-elevated hover:border-[#0071E3] text-[12.5px] font-semibold text-[#1D1D1F] cursor-pointer"
              >
                + {p.title}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 stagger-children">
          {documents.map((d) => {
            const meta = DOC_META[d.docType];
            const Icon = meta.Icon;
            const daysLeft = daysUntilDateKey(d.expiryDate, today);
            const expired = daysLeft < 0;
            const urgent = daysLeft >= 0 && daysLeft <= 30;
            const warn = daysLeft > 30 && daysLeft <= 90;

            const badgeClass =
              expired || urgent ? 'tint-red' : warn ? 'tint-amber' : 'tint-emerald';
            const badgeText = expired
              ? `Expirou há ${Math.abs(daysLeft)}d`
              : daysLeft === 0
              ? 'Expira hoje!'
              : daysLeft <= 90
              ? `Faltam ${daysLeft}d`
              : `Válido · ${Math.floor(daysLeft / 30)}m`;

            return (
              <div
                key={d.id}
                className="surface-tile rounded-2xl p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openModal(d)}
                    className="flex items-start gap-2.5 min-w-0 text-left flex-1 cursor-pointer group"
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: meta.color }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#1D1D1F] group-hover:text-[#0071E3] transition-colors truncate">
                        {d.title}
                      </p>
                      <p className="text-[11.5px] text-[#6E6E73] truncate">
                        {[d.provider || meta.short, d.referenceCode].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(d)}
                    title="Apagar"
                    className="w-7 h-7 rounded-lg hover:bg-red-500/15 text-[#86868B] hover:text-red-500 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                  <span className="text-[11.5px] text-[#6E6E73]">
                    Validade: <strong className="text-[#1D1D1F]">{formatDateShortPt(d.expiryDate)}</strong>
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-lg tabular-nums ${badgeClass}`}
                  >
                    {badgeText}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Documento / Garantia */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editTarget ? 'Editar Documento' : 'Guardar Documento ou Garantia'}
        subtitle="Recebe alertas 30 dias antes de expirar e vê a data na Agenda"
        maxWidthClass="sm:max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(Object.keys(DOC_META) as DocumentItemType[]).map((t) => {
              const m = DOC_META[t];
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDocType(t)}
                  className={`px-2 py-2 rounded-xl text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                    docType === t ? 'tint-blue' : 'surface-tile text-[#6E6E73]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                  <span className="truncate">{m.short}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Nome do documento ou garantia
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Cartão de Cidadão / Garantia iPhone / Seguro Carro"
              className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14.5px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                Data de validade
              </label>
              <input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                Loja / Entidade (opcional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="Ex: PCDiga, Worten, IMT"
                className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              N.º Documento / Fatura (opcional)
            </label>
            <input
              type="text"
              maxLength={80}
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder="Ex: FT 2026/10452"
              className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14px]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Notas (opcional)
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Caixa guardada no armário, garantia 3 anos..."
              className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[13.5px] resize-none"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 h-11 rounded-2xl surface-tile text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[14px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'A guardar...' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
