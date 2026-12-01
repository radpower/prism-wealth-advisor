import React, { useRef, useState } from 'react';
import { Loader2, Paperclip } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { prepareReceiptFile } from '../../lib/compression';
import { getSavedVaultPassphrase, saveVaultPassphrase } from '../../lib/crypto';
import { formatFileSize } from '../../lib/format';
import type { Bill, Payment, SpaceScope } from '../../types';
import { VaultPassphrasePrompt } from '../security/VaultPassphrasePrompt';

interface ReceiptUploadButtonProps {
  bill: Bill;
  scope: SpaceScope;
  monthKey: string;
  existingPayment: Payment | null;
  compact?: boolean;
  label?: string;
  onUploaded?: () => void;
}

export function ReceiptUploadButton({
  bill,
  scope,
  monthKey,
  existingPayment,
  compact = false,
  label,
  onUploaded,
}: ReceiptUploadButtonProps) {
  const { household, user, repo, showToast } = useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number>(0);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  if (!household || !user) return null;

  const performEncryptedUpload = async (rawFile: File, passphrase: string) => {
    setBusy(true);
    setProgress(10);
    try {
      const prepared = await prepareReceiptFile(rawFile);
      await repo.uploadReceipt(
        household.id,
        scope,
        bill,
        monthKey,
        prepared.file,
        passphrase,
        user,
        existingPayment,
        (pct) => setProgress(pct)
      );

      if (prepared.wasCompressed) {
        showToast(
          `Comprovativo encriptado e guardado (${formatFileSize(prepared.originalSize)} → ${formatFileSize(prepared.finalSize)})`
        );
      } else {
        showToast(`Comprovativo encriptado e guardado (${formatFileSize(prepared.finalSize)})`);
      }
      onUploaded?.();
    } catch (err) {
      console.error(err);
      showToast(
        err instanceof Error ? err.message : 'Erro ao encriptar/enviar o comprovativo.',
        'error'
      );
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;

    const savedKey = getSavedVaultPassphrase(household.id);
    if (!savedKey) {
      setPendingFile(rawFile);
      return;
    }

    await performEncryptedUpload(rawFile, savedKey);
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        type="button"
        disabled={busy}
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
        title="Anexar fotografia ou PDF encriptado (E2EE)"
        className={
          compact
            ? 'h-8 px-2.5 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#6E6E73] hover:text-[#1D1D1F] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60'
            : 'w-full py-2.5 px-4 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[13.5px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60'
        }
      >
        {busy ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0071E3]" />
            <span className="tabular-nums">{progress > 0 ? `${progress}%` : 'A encriptar...'}</span>
          </>
        ) : (
          <>
            <Paperclip className="w-3.5 h-3.5" />
            <span>{label ?? 'Anexar'}</span>
          </>
        )}
      </button>

      <VaultPassphrasePrompt
        open={Boolean(pendingFile)}
        mode="encrypt"
        onClose={() => setPendingFile(null)}
        onConfirm={(passphrase, remember) => {
          const fileToUpload = pendingFile;
          setPendingFile(null);
          saveVaultPassphrase(household.id, passphrase, remember);
          if (fileToUpload) {
            void performEncryptedUpload(fileToUpload, passphrase);
          }
        }}
      />
    </>
  );
}
