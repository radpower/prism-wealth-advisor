import { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  decryptEnvelopeToBlob,
  getSavedVaultPassphrase,
  isEncryptedEnvelope,
  saveVaultPassphrase,
} from '../../lib/crypto';
import { formatDateTime, formatFileSize } from '../../lib/format';
import type { Bill, Payment, SpaceScope, StoredReceiptData } from '../../types';
import { VaultPassphrasePrompt } from '../security/VaultPassphrasePrompt';
import { Modal } from '../ui/Modal';
import { ReceiptUploadButton } from './ReceiptUploadButton';

interface ReceiptPreviewModalProps {
  open: boolean;
  onClose: () => void;
  bill: Bill | null;
  payment: Payment | null;
  scope: SpaceScope;
  readOnly?: boolean;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function ReceiptPreviewModal({
  open,
  onClose,
  bill,
  payment,
  scope,
  readOnly = false,
}: ReceiptPreviewModalProps) {
  const { household, repo, showToast } = useApp();
  const [zoomed, setZoomed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [storedData, setStoredData] = useState<StoredReceiptData | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [needsPassphrase, setNeedsPassphrase] = useState(false);
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const receipt = payment?.receipt;
  const householdId = household?.id ?? null;
  const receiptId = receipt?.receiptId ?? null;
  const receiptUploadedAt = receipt?.uploadedAt ?? null;
  const scopeKey = scope.kind === 'private' ? `private:${scope.ownerUid}` : 'shared';

  // Passo 1: carregar o documento encriptado do Firestore (só quando abre ou muda o comprovativo)
  useEffect(() => {
    if (!open || !householdId || !receiptId) {
      setStoredData(null);
      setObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setNeedsPassphrase(false);
      setDecryptError(null);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setDecryptError(null);

    repo
      .getReceiptPayload(householdId, scope, receiptId)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setLoadError('Comprovativo não encontrado.');
          return;
        }
        setStoredData(data);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setLoadError('Não foi possível carregar o comprovativo.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, householdId, receiptId, receiptUploadedAt, scopeKey, repo]);

  // Passo 2: desencriptar localmente em Blob URL (e revogar URLs anteriores sem memory leak)
  useEffect(() => {
    if (!open || !householdId || !storedData) return;

    let cancelled = false;

    const unlock = async () => {
      if (!storedData.encrypted && !isEncryptedEnvelope(storedData.payload)) {
        const blob = dataUrlToBlob(storedData.payload);
        const nextUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setObjectUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return nextUrl;
          });
        } else {
          URL.revokeObjectURL(nextUrl);
        }
        return;
      }

      const savedKey = getSavedVaultPassphrase(householdId);
      if (!savedKey) {
        if (!cancelled) setNeedsPassphrase(true);
        return;
      }

      setLoading(true);
      try {
        const blob = await decryptEnvelopeToBlob(
          storedData.payload,
          storedData.contentType,
          savedKey
        );
        const nextUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setObjectUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return nextUrl;
          });
          setNeedsPassphrase(false);
          setDecryptError(null);
        } else {
          URL.revokeObjectURL(nextUrl);
        }
      } catch {
        if (!cancelled) {
          setDecryptError('A chave secreta guardada não corresponde a este comprovativo.');
          setNeedsPassphrase(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void unlock();

    return () => {
      cancelled = true;
    };
  }, [open, householdId, storedData]);

  // Revogar Blob URL ao desmontar o componente
  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const handleManualUnlock = async (passphrase: string, remember: boolean) => {
    if (!household || !storedData) return;
    setLoading(true);
    setDecryptError(null);
    try {
      const blob = await decryptEnvelopeToBlob(
        storedData.payload,
        storedData.contentType,
        passphrase
      );
      saveVaultPassphrase(household.id, passphrase, remember);
      setObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
      setNeedsPassphrase(false);
    } catch {
      setDecryptError('Chave secreta incorreta. Tenta novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (!open || !household || !bill || !payment || !receipt) return null;

  const isPdf =
    receipt.contentType === 'application/pdf' ||
    receipt.fileName.toLowerCase().endsWith('.pdf');

  const handleDelete = async () => {
    if (readOnly) return;
    if (!window.confirm('Remover este comprovativo?')) return;
    setDeleting(true);
    try {
      await repo.deleteReceipt(household.id, scope, payment);
      showToast('Comprovativo removido.', 'info');
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Não foi possível remover o comprovativo.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={bill.name}
        subtitle={`${receipt.fileName} · ${formatFileSize(receipt.sizeBytes)} · Enviado a ${formatDateTime(receipt.uploadedAt)}`}
        maxWidthClass="sm:max-w-2xl"
      >
        <div className="space-y-4">
          {receipt.encrypted && (
            <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Encriptado ponta-a-ponta (AES-256)</span>
            </div>
          )}

          {/* Pré-visualização */}
          <div className="rounded-2xl bg-[#F5F5F7] border border-black/[0.06] overflow-hidden flex items-center justify-center min-h-[260px] max-h-[60dvh]">
            {loading ? (
              <div className="flex flex-col items-center gap-2.5 text-[#6E6E73] py-16">
                <Loader2 className="w-6 h-6 animate-spin text-[#0071E3]" />
                <span className="text-[13px]">A desencriptar comprovativo...</span>
              </div>
            ) : loadError ? (
              <div className="text-[13.5px] text-red-600 py-14 px-4 text-center">{loadError}</div>
            ) : !objectUrl ? (
              <div className="flex flex-col items-center gap-3 py-14 px-4 text-center">
                <div className="w-11 h-11 rounded-2xl bg-white border border-black/5 flex items-center justify-center text-[#0071E3]">
                  <KeyRound className="w-5 h-5" />
                </div>
                <p className="text-[14px] font-medium text-[#1D1D1F]">
                  Comprovativo protegido por chave secreta
                </p>
                <button
                  type="button"
                  onClick={() => setNeedsPassphrase(true)}
                  className="px-4 py-2 rounded-xl bg-[#0071E3] text-white text-[13.5px] font-medium cursor-pointer"
                >
                  Introduzir chave secreta
                </button>
              </div>
            ) : isPdf ? (
              <div className="w-full h-[55dvh] flex flex-col">
                <iframe
                  src={objectUrl}
                  title={receipt.fileName}
                  className="w-full flex-1 bg-white"
                />
                <div className="p-2.5 bg-white border-t border-black/[0.06] flex items-center justify-between text-[12px] text-[#6E6E73]">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-red-500" />
                    Documento PDF
                  </span>
                  <a
                    href={objectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0071E3] font-medium inline-flex items-center gap-1 hover:underline"
                  >
                    <span>Abrir em ecrã inteiro</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ) : (
              <div
                className={`w-full max-h-[60dvh] overflow-auto flex items-center justify-center p-2 cursor-zoom-in ${
                  zoomed ? 'cursor-zoom-out' : ''
                }`}
                onClick={() => setZoomed((z) => !z)}
              >
                <img
                  src={objectUrl}
                  alt={`Comprovativo de ${bill.name}`}
                  className={`rounded-xl transition-all duration-200 ${
                    zoomed ? 'max-w-none w-[150%]' : 'max-h-[56dvh] w-auto object-contain'
                  }`}
                />
              </div>
            )}
          </div>

          {/* Barra de ações */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {!isPdf && (
              <button
                type="button"
                disabled={!objectUrl}
                onClick={() => setZoomed((z) => !z)}
                className="py-2.5 px-3 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] disabled:opacity-50 text-[#1D1D1F] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
                <span>{zoomed ? 'Reduzir' : 'Ampliar'}</span>
              </button>
            )}

            <a
              href={objectUrl ?? '#'}
              download={receipt.fileName}
              aria-disabled={!objectUrl}
              className={`py-2.5 px-3 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                !objectUrl ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <Download className="w-4 h-4" />
              <span>Descarregar</span>
            </a>

            {!readOnly && (
              <ReceiptUploadButton
                bill={bill}
                scope={scope}
                monthKey={payment.monthKey}
                existingPayment={payment}
                label="Substituir"
              />
            )}

            {!readOnly && (
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="py-2.5 px-3 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{deleting ? 'A apagar...' : 'Remover'}</span>
              </button>
            )}
          </div>
        </div>
      </Modal>

      <VaultPassphrasePrompt
        open={needsPassphrase}
        mode="decrypt"
        errorMessage={decryptError}
        onClose={() => setNeedsPassphrase(false)}
        onConfirm={handleManualUnlock}
      />
    </>
  );
}
