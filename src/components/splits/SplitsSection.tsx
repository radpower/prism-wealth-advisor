import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HandCoins,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTime, formatEuro, parseCurrencyInput } from '../../lib/format';
import { shareOrCopyWhatsAppSummary } from '../../lib/whatsappSummary';
import type { SplitDebt, SplitDirection } from '../../types';
import { Modal } from '../ui/Modal';

export function SplitsSection() {
  const { household, splits, repo, showToast, tx } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SplitDebt | null>(null);
  const [personName, setPersonName] = useState('');
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState<SplitDirection>('owed_to_me');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showSettled, setShowSettled] = useState(false);

  const openSplits = useMemo(() => splits.filter((s) => s.status === 'open'), [splits]);
  const settledSplits = useMemo(() => splits.filter((s) => s.status === 'settled'), [splits]);

  const totals = useMemo(() => {
    let owedToMe = 0;
    let iOwe = 0;
    for (const s of openSplits) {
      if (s.direction === 'owed_to_me') owedToMe += s.amount;
      else iOwe += s.amount;
    }
    return { owedToMe, iOwe, net: owedToMe - iOwe };
  }, [openSplits]);

  if (!household) return null;

  const openCreate = (defaultDir: SplitDirection = 'owed_to_me') => {
    setEditing(null);
    setPersonName('');
    setReason('');
    setAmount('');
    setDirection(defaultDir);
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (item: SplitDebt) => {
    setEditing(item);
    setPersonName(item.personName);
    setReason(item.reason);
    setAmount(String(item.amount).replace('.', ','));
    setDirection(item.direction);
    setNotes(item.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPerson = personName.trim();
    const cleanReason = reason.trim();
    const parsed = parseCurrencyInput(amount);

    if (!cleanPerson) {
      showToast('Indica o nome da pessoa.', 'error');
      return;
    }
    if (!cleanReason) {
      showToast('Indica o motivo (ex: Jantar, Gasolina, Uber).', 'error');
      return;
    }
    if (parsed === null || parsed <= 0) {
      showToast('Indica um valor válido superior a 0 €.', 'error');
      return;
    }

    setSaving(true);
    try {
      await repo.saveSplit(
        household.id,
        {
          personName: cleanPerson,
          reason: cleanReason,
          amount: parsed,
          direction,
          status: editing?.status ?? 'open',
          settledAt: editing?.settledAt ?? null,
          notes,
        },
        editing?.id
      );
      showToast(editing ? 'Acerto atualizado!' : 'Acerto registado!');
      setModalOpen(false);
    } catch (err) {
      console.error(err);
      showToast('Não foi possível guardar o acerto.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSettled = async (item: SplitDebt) => {
    if (busyId) return;
    const next = item.status === 'open' ? 'settled' : 'open';
    setBusyId(item.id);
    try {
      await repo.setSplitStatus(household.id, item, next);
      showToast(
        next === 'settled'
          ? item.direction === 'owed_to_me'
            ? `${item.personName} marcou como recebido (${formatEuro(item.amount)})!`
            : `Dívida a ${item.personName} marcada como paga!`
          : 'Acerto reaberto.',
        next === 'settled' ? 'success' : 'info'
      );
    } catch (err) {
      console.error(err);
      showToast('Não foi possível atualizar o estado.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: SplitDebt) => {
    if (busyId) return;
    if (!window.confirm(`Apagar o registo com ${item.personName} (${formatEuro(item.amount)})?`)) {
      return;
    }
    setBusyId(item.id);
    try {
      await repo.deleteSplit(household.id, item.id);
      showToast('Registo eliminado.', 'info');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível eliminar.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemindWhatsApp = async (item: SplitDebt) => {
    const text = `Boas ${item.personName}! Só a lembrar daqueles ${formatEuro(item.amount)} (${item.reason}) quando puderes mandar por MB WAY 👍`;
    try {
      const outcome = await shareOrCopyWhatsAppSummary(text);
      if (outcome === 'copied') {
        showToast('Mensagem copiada — pronta a colar no WhatsApp!');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      showToast('Não foi possível copiar o lembrete.', 'error');
    }
  };

  return (
    <>
      <div className="space-y-4">
        {/* Cabeçalho + Resumo */}
        <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/12 text-indigo-600 flex items-center justify-center shrink-0">
                <HandCoins className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
                  {tx('Splits & MB WAY', 'Acertos & MB WAY')}
                </h2>
                <p className="text-[12.5px] text-[#6E6E73]">
                  {tx('Shared dinners, fuel, Uber rides or loans with friends', 'Jantares divididos, gasolina, Uber ou empréstimos com amigos')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openCreate('owed_to_me')}
              className="h-9 px-3.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span>{tx('New Split', 'Novo Acerto')}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-emerald-50/70 px-3.5 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                {tx('Owed to me', 'Devem-me')}
              </p>
              <p className="text-[19px] sm:text-[22px] font-semibold text-emerald-700 tabular-nums money-sensitive mt-0.5">
                +{formatEuro(totals.owedToMe)}
              </p>
            </div>

            <div className="rounded-2xl bg-amber-50/70 px-3.5 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                {tx('I owe', 'Devo')}
              </p>
              <p className="text-[19px] sm:text-[22px] font-semibold text-amber-800 tabular-nums money-sensitive mt-0.5">
                -{formatEuro(totals.iOwe)}
              </p>
            </div>

            <div className="rounded-2xl bg-[#F5F5F7] px-3.5 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                {tx('Net', 'Balanço')}
              </p>
              <p
                className={`text-[19px] sm:text-[22px] font-semibold tabular-nums money-sensitive mt-0.5 ${
                  totals.net > 0
                    ? 'text-emerald-700'
                    : totals.net < 0
                    ? 'text-red-600'
                    : 'text-[#1D1D1F]'
                }`}
              >
                {totals.net > 0 ? `+${formatEuro(totals.net)}` : formatEuro(totals.net)}
              </p>
            </div>
          </div>
        </section>

        {/* Acertos em aberto */}
        <section className="apple-card rounded-[26px] p-5 sm:p-6 space-y-3">
          <h3 className="text-[15px] font-semibold text-[#1D1D1F]">
            {tx('Open splits', 'Por acertar')} ({openSplits.length})
          </h3>

          {openSplits.length === 0 ? (
            <div className="rounded-2xl bg-[#F5F5F7] p-7 text-center space-y-1">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
              <p className="text-[14px] font-semibold text-[#1D1D1F]">
                {tx('All settled with everyone!', 'Contas certas com toda a gente!')}
              </p>
              <p className="text-[12.5px] text-[#6E6E73]">
                {tx(
                  'Track shared expenses or loans here so you never forget an MB WAY transfer.',
                  'Regista aqui quando pagares algo a meias ou emprestares dinheiro para não te esqueceres.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {openSplits.map((item) => {
                const isOwedToMe = item.direction === 'owed_to_me';
                const busy = busyId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#F5F5F7] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isOwedToMe
                            ? 'bg-emerald-500/15 text-emerald-600'
                            : 'bg-amber-500/15 text-amber-600'
                        }`}
                      >
                        {isOwedToMe ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-[14.5px] font-semibold text-[#1D1D1F]">
                            {item.personName}
                          </p>
                          <span
                            className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
                              isOwedToMe
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isOwedToMe ? 'Deve-me' : 'Eu devo'}
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
                          {item.reason}
                          {item.notes ? ` · ${item.notes}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 flex-wrap">
                      <span
                        className={`text-[16px] font-semibold tabular-nums money-sensitive mr-1 ${
                          isOwedToMe ? 'text-emerald-700' : 'text-amber-800'
                        }`}
                      >
                        {isOwedToMe ? `+${formatEuro(item.amount)}` : `-${formatEuro(item.amount)}`}
                      </span>

                      {isOwedToMe && (
                        <button
                          type="button"
                          onClick={() => handleRemindWhatsApp(item)}
                          title="Enviar lembrete no WhatsApp"
                          className="h-8 px-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 text-[12px] font-medium inline-flex items-center gap-1 border border-black/5 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Lembrar</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleSettled(item)}
                        className="h-8 px-3 rounded-xl bg-[#28A745] hover:bg-[#23963D] text-white text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                        <span>{isOwedToMe ? 'Recebido' : 'Pago'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label={`Editar acerto com ${item.personName}`}
                        className="w-8 h-8 rounded-xl bg-white hover:bg-[#FAFAFC] text-[#6E6E73] hover:text-[#1D1D1F] flex items-center justify-center border border-black/5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(item)}
                        aria-label={`Apagar acerto com ${item.personName}`}
                        className="w-8 h-8 rounded-xl hover:bg-red-50 text-[#86868B] hover:text-red-600 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Histórico de Acertos Liquidados */}
          {settledSplits.length > 0 && (
            <div className="pt-3 border-t border-black/[0.05]">
              <button
                type="button"
                onClick={() => setShowSettled((v) => !v)}
                className="w-full flex items-center justify-between text-[12.5px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
              >
                <span>
                  {showSettled
                    ? 'Ocultar histórico liquidado'
                    : `Histórico liquidado (${settledSplits.length})`}
                </span>
                {showSettled ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showSettled && (
                <div className="mt-2.5 space-y-1.5 animate-fade-in">
                  {settledSplits.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F5F5F7] opacity-80"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[#6E6E73] line-through truncate">
                          {item.personName} · {item.reason}
                        </p>
                        <p className="text-[11px] text-[#86868B]">
                          Liquidado{item.settledAt ? ` a ${formatDateTime(item.settledAt)}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[13px] font-semibold text-[#6E6E73] tabular-nums money-sensitive">
                          {formatEuro(item.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleSettled(item)}
                          title="Reabrir"
                          className="w-7 h-7 rounded-lg hover:bg-white text-[#6E6E73] flex items-center justify-center cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="Apagar"
                          className="w-7 h-7 rounded-lg hover:bg-red-50 text-[#86868B] hover:text-red-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Modal Criar/Editar Acerto */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Acerto' : 'Novo Acerto / MB WAY'}
        subtitle="Regista facilmente quem te deve ou a quem deves"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDirection('owed_to_me')}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                direction === 'owed_to_me'
                  ? 'border-emerald-500 bg-emerald-50'
                  : 'border-black/[0.06] bg-[#F5F5F7]'
              }`}
            >
              <p className="text-[13.5px] font-semibold text-[#1D1D1F]">Devem-me</p>
              <p className="text-[11.5px] text-[#6E6E73]">Eu paguei / emprestei</p>
            </button>

            <button
              type="button"
              onClick={() => setDirection('i_owe')}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                direction === 'i_owe'
                  ? 'border-amber-500 bg-amber-50'
                  : 'border-black/[0.06] bg-[#F5F5F7]'
              }`}
            >
              <p className="text-[13.5px] font-semibold text-[#1D1D1F]">Eu devo</p>
              <p className="text-[11.5px] text-[#6E6E73]">Tenho de enviar MB WAY</p>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7 space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[#6E6E73]">Pessoa</label>
              <input
                type="text"
                required
                autoFocus
                maxLength={60}
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="Ex: João, Marta, Tiago..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14.5px]"
              />
            </div>

            <div className="sm:col-span-5 space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[#6E6E73]">Valor (€)</label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="12,50"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[15px] font-semibold tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-[#6E6E73]">Motivo</label>
            <input
              type="text"
              required
              maxLength={120}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex: Jantar sexta, Gasolina viagem, Uber..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14.5px]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-[#6E6E73]">
              Nota (opcional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Dividido por 3 pessoas"
              className="w-full px-3.5 py-2 rounded-xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[13.5px]"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 h-11 rounded-2xl bg-[#F5F5F7] text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[14px] font-medium shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'A guardar...' : editing ? 'Guardar' : 'Adicionar'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
