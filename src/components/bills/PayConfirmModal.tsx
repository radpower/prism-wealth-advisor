import React, { useEffect, useRef, useState } from 'react';
import { Check, Paperclip } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { prepareReceiptFile } from '../../lib/compression';
import { getSavedVaultPassphrase, saveVaultPassphrase } from '../../lib/crypto';
import { formatEuro, formatFileSize, formatMonthLabel } from '../../lib/format';
import type { MonthlyBillItem } from '../../types';
import { VaultPassphrasePrompt } from '../security/VaultPassphrasePrompt';
import { Modal } from '../ui/Modal';
import { CardSelector } from '../wallet/CardSelector';

interface PayConfirmModalProps {
  item: MonthlyBillItem | null;
  monthKey: string;
  onClose: () => void;
}

export function PayConfirmModal({ item, monthKey, onClose }: PayConfirmModalProps) {
  const { household, user, activeWriteScope, repo, showToast } = useApp();
  const [amountInput, setAmountInput] = useState('');
  const [notes, setNotes] = useState('');
  const [accountId, setAccountId] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [askVaultKey, setAskVaultKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeBillId = item?.bill.id ?? null;
  useEffect(() => {
    if (item) {
      setAmountInput(String(item.payment?.amountPaid || item.bill.amount));
      setNotes(item.payment?.notes ?? '');
      setAccountId(item.payment?.accountId ?? item.bill.accountId ?? null);
      setSelectedFile(null);
      setAskVaultKey(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBillId, monthKey]);

  if (!item || !household || !user) return null;

  const executePayment = async (vaultPassphrase?: string) => {
    const parsed = Number(amountInput.trim().replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000000) {
      showToast('Introduz um valor pago válido (ex: 68,40).', 'error');
      return;
    }

    setSubmitting(true);
    const scope = item.scope ?? activeWriteScope;
    try {
      const savedPayment = await repo.markBillPaid(household.id, scope, {
        bill: item.bill,
        monthKey,
        amountPaid: Math.round(parsed * 100) / 100,
        user,
        existingPayment: item.payment,
        notes,
        accountId,
      });

      if (selectedFile && vaultPassphrase) {
        const prepared = await prepareReceiptFile(selectedFile);
        await repo.uploadReceipt(
          household.id,
          scope,
          item.bill,
          monthKey,
          prepared.file,
          vaultPassphrase,
          user,
          savedPayment
        );
        showToast(`Pago (${formatEuro(parsed)}) com comprovativo encriptado!`);
      } else {
        showToast(`${item.bill.name} marcada como paga (${formatEuro(parsed)}).`);
      }

      onClose();
    } catch (err) {
      console.error(err);
      showToast(
        err instanceof Error ? err.message : 'Erro ao registar o pagamento.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFile) {
      const savedKey = getSavedVaultPassphrase(household.id);
      if (!savedKey) {
        setAskVaultKey(true);
        return;
      }
      await executePayment(savedKey);
      return;
    }
    await executePayment();
  };

  return (
    <>
      <Modal
        open={Boolean(item)}
        onClose={onClose}
        title="Confirmar Pagamento"
        subtitle={`${item.bill.name} · ${formatMonthLabel(monthKey)}`}
        maxWidthClass="sm:max-w-md"
      >
        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Valor exato pago (€)
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              autoFocus
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value.replace(/[^0-9.,]/g, ''))}
              className="w-full px-4 py-3.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[22px] font-semibold tabular-nums text-center"
            />
            <p className="text-[12px] text-[#86868B] text-center mt-1.5">
              Estimativa habitual: {formatEuro(item.bill.amount)}
            </p>
          </div>

          <CardSelector
            value={accountId}
            onChange={setAccountId}
            label="Cartão utilizado no pagamento"
            noneLabel="Não deduzir de cartão"
          />

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Nota do mês (opcional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Pago por MB WAY"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[14px]"
            />
          </div>

          {/* Comprovativo opcional no ato do pagamento */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3 px-4 rounded-2xl border border-dashed border-black/15 hover:border-[#0071E3] bg-[#F5F5F7]/60 hover:bg-[#0071E3]/[0.04] text-[13.5px] font-medium text-[#1D1D1F] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Paperclip className="w-4 h-4 text-[#0071E3]" />
              <span className="truncate">
                {selectedFile
                  ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                  : 'Anexar comprovativo encriptado (Foto ou PDF)'}
              </span>
            </button>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-12 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] font-medium text-[14.5px] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || !amountInput}
              className="flex-[1.5] h-12 rounded-2xl bg-[#28A745] hover:bg-[#23963D] disabled:opacity-50 text-white font-medium text-[14.5px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" strokeWidth={2.5} />
              <span>{submitting ? 'A guardar...' : 'Marcar como paga'}</span>
            </button>
          </div>
        </form>
      </Modal>

      <VaultPassphrasePrompt
        open={askVaultKey}
        mode="encrypt"
        onClose={() => setAskVaultKey(false)}
        onConfirm={(passphrase, remember) => {
          setAskVaultKey(false);
          saveVaultPassphrase(household.id, passphrase, remember);
          void executePayment(passphrase);
        }}
      />
    </>
  );
}
