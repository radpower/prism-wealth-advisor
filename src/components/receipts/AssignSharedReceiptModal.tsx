import { useState } from 'react';
import { Check, FileText, Image as ImageIcon, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { prepareReceiptFile } from '../../lib/compression';
import { getSavedVaultPassphrase, saveVaultPassphrase } from '../../lib/crypto';
import { formatEuro, formatFileSize, formatMonthLabel } from '../../lib/format';
import type { MonthlyBillItem } from '../../types';
import { VaultPassphrasePrompt } from '../security/VaultPassphrasePrompt';
import { BrandAvatar } from '../ui/BrandAvatar';
import { Modal } from '../ui/Modal';

interface AssignSharedReceiptModalProps {
  file: File | null;
  items: MonthlyBillItem[];
  monthKey: string;
  onClose: () => void;
}

export function AssignSharedReceiptModal({
  file,
  items,
  monthKey,
  onClose,
}: AssignSharedReceiptModalProps) {
  const { household, user, activeWriteScope, repo, showToast } = useApp();
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [alsoMarkPaid, setAlsoMarkPaid] = useState(true);
  const [busy, setBusy] = useState(false);
  const [askVaultKey, setAskVaultKey] = useState(false);

  if (!file || !household || !user) return null;

  const writableItems = items.filter((i) => !i.readOnly);
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const chosenItem = writableItems.find((i) => i.bill.id === selectedBillId) ?? null;

  const executeAssign = async (passphrase: string) => {
    if (!chosenItem) return;
    const targetScope = chosenItem.scope ?? activeWriteScope;
    setBusy(true);
    try {
      let paymentRef = chosenItem.payment;
      if (alsoMarkPaid && !chosenItem.isPaid) {
        paymentRef = await repo.markBillPaid(household.id, targetScope, {
          bill: chosenItem.bill,
          monthKey,
          amountPaid: chosenItem.bill.amount,
          user,
          existingPayment: chosenItem.payment,
        });
      }

      const prepared = await prepareReceiptFile(file);
      await repo.uploadReceipt(
        household.id,
        targetScope,
        chosenItem.bill,
        monthKey,
        prepared.file,
        passphrase,
        user,
        paymentRef
      );

      showToast(
        alsoMarkPaid && !chosenItem.isPaid
          ? `${chosenItem.bill.name} marcada como paga e comprovativo encriptado!`
          : `Comprovativo encriptado e anexado a ${chosenItem.bill.name}!`
      );
      onClose();
    } catch (err) {
      console.error(err);
      showToast(
        err instanceof Error ? err.message : 'Erro ao guardar comprovativo partilhado.',
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = () => {
    if (!chosenItem) return;
    const savedKey = getSavedVaultPassphrase(household.id);
    if (!savedKey) {
      setAskVaultKey(true);
      return;
    }
    void executeAssign(savedKey);
  };

  return (
    <>
      <Modal
        open={Boolean(file)}
        onClose={onClose}
        title="Comprovativo Recebido"
        subtitle={`Escolhe a que conta de ${formatMonthLabel(monthKey)} pertence`}
        maxWidthClass="sm:max-w-lg"
      >
        <div className="space-y-4">
          {/* Ficheiro recebido */}
          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#0071E3]/[0.08] border border-[#0071E3]/20">
            <div className="w-10 h-10 rounded-xl bg-white text-[#0071E3] flex items-center justify-center shrink-0">
              {isPdf ? <FileText className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">{file.name}</p>
              <p className="text-[12px] text-[#6E6E73]">
                {formatFileSize(file.size)} · Será encriptado (AES-256)
              </p>
            </div>
          </div>

          {/* Lista de contas do mês */}
          {writableItems.length === 0 ? (
            <p className="text-[13.5px] text-[#6E6E73] text-center py-6">
              Não existem contas editáveis neste mês. Cria primeiro a conta no dashboard.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto no-scrollbar">
              {writableItems.map((item) => {
                const active = selectedBillId === item.bill.id;
                return (
                  <button
                    key={item.bill.id}
                    type="button"
                    onClick={() => setSelectedBillId(item.bill.id)}
                    className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0071E3]/10 border-[#0071E3] ring-1 ring-[#0071E3]'
                        : 'bg-[#F5F5F7] border-transparent hover:bg-[#ECECF0]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BrandAvatar
                        billName={item.bill.name}
                        categoryIcon={item.category?.icon}
                        categoryColor={item.category?.color}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                          {item.bill.name}
                        </p>
                        <p className="text-[11.5px] text-[#6E6E73]">
                          {item.isPaid ? 'Já paga' : `Pendente · dia ${item.dueDayClamped}`}
                        </p>
                      </div>
                    </div>
                    <span className="text-[14px] font-semibold tabular-nums text-[#1D1D1F] shrink-0">
                      {formatEuro(item.effectiveAmount)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {chosenItem && !chosenItem.isPaid && (
            <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#F5F5F7] cursor-pointer">
              <span className="text-[13.5px] font-medium text-[#1D1D1F]">
                Marcar conta logo como Paga ({formatEuro(chosenItem.bill.amount)})
              </span>
              <input
                type="checkbox"
                checked={alsoMarkPaid}
                onChange={(e) => setAlsoMarkPaid(e.target.checked)}
                className="w-5 h-5 accent-[#28A745] cursor-pointer shrink-0"
              />
            </label>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-12 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy || !chosenItem}
              onClick={handleConfirm}
              className="flex-[1.5] h-12 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-45 text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>A encriptar...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Guardar comprovativo</span>
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>

      <VaultPassphrasePrompt
        open={askVaultKey}
        mode="encrypt"
        onClose={() => setAskVaultKey(false)}
        onConfirm={(passphrase, remember) => {
          setAskVaultKey(false);
          saveVaultPassphrase(household.id, passphrase, remember);
          void executeAssign(passphrase);
        }}
      />
    </>
  );
}
