import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  FileText,
  Image as ImageIcon,
  Loader2,
  Pencil,
  RefreshCw,
  Repeat,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FREQUENCY_LABELS } from '../../lib/billing';
import { IRS_CATEGORY_MAP } from '../../lib/irs';
import { prepareReceiptFile } from '../../lib/compression';
import { getSavedVaultPassphrase, saveVaultPassphrase } from '../../lib/crypto';
import { formatDateTime, formatEuro, formatFileSize, formatShortDate } from '../../lib/format';
import type { MonthlyBillItem } from '../../types';
import { ReceiptUploadButton } from '../receipts/ReceiptUploadButton';
import { VaultPassphrasePrompt } from '../security/VaultPassphrasePrompt';
import { BrandAvatar } from '../ui/BrandAvatar';
import { CategoryIcon } from '../ui/Icon';
import { BankBrandMark } from '../wallet/BankCardVisual';

interface BillCardProps {
  item: MonthlyBillItem;
  monthKey: string;
  onEdit: (item: MonthlyBillItem) => void;
  onRequestVariablePay: (item: MonthlyBillItem) => void;
  onPreviewReceipt: (item: MonthlyBillItem) => void;
  onOpenHistory: (item: MonthlyBillItem) => void;
}

export function BillCard({
  item,
  monthKey,
  onEdit,
  onRequestVariablePay,
  onPreviewReceipt,
  onOpenHistory,
}: BillCardProps) {
  const { household, user, activeWriteScope, bankAccounts, repo, showToast } = useApp();
  const [toggling, setToggling] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [pendingDropFile, setPendingDropFile] = useState<File | null>(null);

  const { bill, payment, category, isPaid, effectiveAmount, alertLevel, daysUntilDue, dueDate } = item;
  const itemScope = item.scope ?? activeWriteScope;
  const isReadOnly = Boolean(item.readOnly);
  const catColor = category?.color ?? '#64748B';
  const linkedAccountId = payment?.accountId ?? bill.accountId ?? null;
  const linkedAccount = linkedAccountId
    ? bankAccounts.find((a) => a.id === linkedAccountId) ?? null
    : null;
  const hasReceipt = Boolean(payment?.receipt);
  const isPdfReceipt =
    payment?.receipt?.contentType === 'application/pdf' ||
    payment?.receipt?.fileName.toLowerCase().endsWith('.pdf');

  const handleTogglePaid = async () => {
    if (!household || !user || toggling || isReadOnly) return;

    if (isPaid) {
      setToggling(true);
      try {
        await repo.markBillPending(household.id, itemScope, bill, monthKey, payment);
        showToast(`${bill.name} marcada como pendente.`, 'info');
      } catch (err) {
        console.error(err);
        showToast('Não foi possível atualizar o estado.', 'error');
      } finally {
        setToggling(false);
      }
      return;
    }

    if (bill.isVariable) {
      onRequestVariablePay(item);
      return;
    }

    setToggling(true);
    try {
      await repo.markBillPaid(household.id, itemScope, {
        bill,
        monthKey,
        amountPaid: bill.amount,
        user,
        existingPayment: payment,
      });
      showToast(`${bill.name} marcada como paga!`);
    } catch (err) {
      console.error(err);
      showToast('Não foi possível registar o pagamento.', 'error');
    } finally {
      setToggling(false);
    }
  };

  const handleDeleteOrphan = async () => {
    if (!household || !payment || toggling || isReadOnly) return;
    if (
      !window.confirm(
        `Eliminar permanentemente este registo de pagamento ("${bill.name}") e o seu comprovativo?`
      )
    ) {
      return;
    }
    setToggling(true);
    try {
      await repo.deletePaymentRecord(household.id, itemScope, payment);
      showToast('Registo eliminado.', 'info');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível eliminar o registo.', 'error');
    } finally {
      setToggling(false);
    }
  };

  const handleCopyReference = async () => {
    if (!bill.paymentReference) return;
    try {
      await navigator.clipboard.writeText(bill.paymentReference);
      setCopiedRef(true);
      showToast('IBAN / Referência copiado!');
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      showToast('Não foi possível copiar.', 'error');
    }
  };

  // Drag & Drop de PDF / Foto diretamente no cartão no PC
  const uploadDroppedFile = async (rawFile: File, passphrase: string) => {
    if (!household || !user || isReadOnly) return;
    setDropping(true);
    try {
      const prepared = await prepareReceiptFile(rawFile);
      await repo.uploadReceipt(
        household.id,
        itemScope,
        bill,
        monthKey,
        prepared.file,
        passphrase,
        user,
        payment
      );
      showToast(
        `Comprovativo encriptado e anexado (${formatFileSize(prepared.finalSize)})!`
      );
    } catch (err) {
      console.error(err);
      showToast(
        err instanceof Error ? err.message : 'Erro ao anexar o ficheiro largado.',
        'error'
      );
    } finally {
      setDropping(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (isReadOnly || !e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (!household || !user || dropping || isReadOnly) return;
    const droppedFile = e.dataTransfer.files?.[0];
    if (!droppedFile) return;

    const savedKey = getSavedVaultPassphrase(household.id);
    if (!savedKey) {
      setPendingDropFile(droppedFile);
      return;
    }
    void uploadDroppedFile(droppedFile, savedKey);
  };

  const getDueBadge = () => {
    if (isPaid) return null;
    if (alertLevel === 'overdue') {
      const overdueDays = Math.abs(daysUntilDue);
      if (bill.isDirectDebit) {
        return (
          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80">
            <Clock className="w-3 h-3" />
            {overdueDays === 1
              ? 'Débito previsto ontem · confirmar'
              : `Débito previsto há ${overdueDays} dias · confirmar`}
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 text-[11.5px] font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200/70">
          <AlertCircle className="w-3 h-3" />
          {overdueDays === 1 ? 'Em atraso há 1 dia' : `Em atraso há ${overdueDays} dias`}
        </span>
      );
    }
    if (alertLevel === 'soon') {
      const text = bill.isDirectDebit
        ? daysUntilDue === 0
          ? 'Debitada hoje'
          : daysUntilDue === 1
          ? 'Debitada amanhã'
          : `Debitada em ${daysUntilDue} dias`
        : daysUntilDue === 0
        ? 'Vence hoje'
        : daysUntilDue === 1
        ? 'Vence amanhã'
        : `Vence em ${daysUntilDue} dias`;
      return (
        <span className="inline-flex items-center gap-1 text-[11.5px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80">
          <Clock className="w-3 h-3" />
          {text}
        </span>
      );
    }
    return (
      <span className="text-[12px] text-[#86868B]">
        {bill.isDirectDebit
          ? `Debitada a ${formatShortDate(dueDate)}`
          : `Vence a ${formatShortDate(dueDate)}`}
      </span>
    );
  };

  return (
    <>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative apple-card rounded-[22px] p-4 sm:px-5 transition-all duration-200 ${
          isDragOver
            ? 'ring-2 ring-[#0071E3] scale-[1.008]'
            : isPaid
            ? 'opacity-85 hover:opacity-100'
            : alertLevel === 'overdue'
            ? bill.isDirectDebit
              ? 'ring-1 ring-amber-200/80'
              : 'ring-1 ring-red-200/80'
            : alertLevel === 'soon'
            ? 'ring-1 ring-amber-200/80'
            : ''
        }`}
      >
        {/* Overlay subtil durante Drag & Drop */}
        {(isDragOver || dropping) && (
          <div className="absolute inset-0 z-10 rounded-[22px] bg-[#0071E3]/10 backdrop-blur-[2px] flex items-center justify-center pointer-events-none">
            <div className="px-4 py-2 rounded-full bg-[#0071E3] text-white text-[13px] font-medium inline-flex items-center gap-2 shadow-lg">
              {dropping ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>A encriptar e guardar...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Larga aqui o comprovativo para {bill.name}</span>
                </>
              )}
            </div>
          </div>
        )}

        <div className="flex items-start gap-3.5">
          {/* Botão de 1 toque para marcar Paga / Pendente */}
          <button
            type="button"
            disabled={toggling || isReadOnly}
            onClick={handleTogglePaid}
            aria-label={
              isReadOnly
                ? `${bill.name} (${isPaid ? 'Paga' : 'Pendente'} · apenas leitura)`
                : isPaid
                ? `Marcar ${bill.name} como pendente`
                : `Marcar ${bill.name} como paga`
            }
            className={`mt-1 w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
              isReadOnly ? 'cursor-default opacity-80' : 'cursor-pointer active:scale-90'
            } ${
              isPaid
                ? 'bg-[#28A745] text-white shadow-sm shadow-emerald-500/25 animate-pop-check'
                : isReadOnly
                ? 'border-2 border-black/15 text-transparent'
                : 'border-2 border-black/15 hover:border-[#28A745] hover:bg-emerald-50 text-transparent hover:text-emerald-600'
            }`}
          >
            <Check className="w-4 h-4" strokeWidth={3} />
          </button>

          {/* Informação principal */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <BrandAvatar
                  billName={bill.name}
                  categoryIcon={category?.icon}
                  categoryColor={catColor}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3
                      className={`text-[15.5px] font-semibold tracking-[-0.015em] truncate ${
                        isPaid ? 'text-[#6E6E73] line-through decoration-black/20' : 'text-[#1D1D1F]'
                      }`}
                    >
                      {bill.name}
                    </h3>
                    {item.ownerLabel && (
                      <span
                        className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
                          itemScope.kind === 'shared'
                            ? 'bg-emerald-50 text-emerald-700'
                            : isReadOnly
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-[#0071E3]/10 text-[#0071E3]'
                        }`}
                      >
                        {item.ownerLabel}
                      </span>
                    )}
                    {bill.isVariable && (
                      <span className="text-[10.5px] font-medium px-1.5 py-0.5 rounded-md bg-black/[0.05] text-[#6E6E73]">
                        Variável
                      </span>
                    )}
                    {bill.isDirectDebit && (
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-medium px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                        <RefreshCw className="w-2.5 h-2.5" />
                        Débito direto
                      </span>
                    )}
                    {bill.irsCategory && bill.irsCategory !== 'none' && (
                      <span className="text-[10.5px] font-medium px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                        IRS · {IRS_CATEGORY_MAP.get(bill.irsCategory)?.shortLabel ?? 'Dedutível'}
                      </span>
                    )}
                    {linkedAccount && (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-semibold pl-1 pr-2 py-0.5 rounded-md text-white"
                        style={{ backgroundColor: linkedAccount.colorFrom }}
                      >
                        <BankBrandMark bankKey={linkedAccount.bankKey} size="xs" />
                        <span>{linkedAccount.name}</span>
                      </span>
                    )}
                  </div>

                  {/* Meta: Categoria + Recorrência + Vencimento */}
                  <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 mt-1">
                    <span className="inline-flex items-center gap-1 text-[12.5px] text-[#6E6E73]">
                      <CategoryIcon
                        name={category?.icon ?? 'Tag'}
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: catColor }}
                      />
                      <span>{category?.name ?? 'Sem categoria'}</span>
                    </span>

                    {bill.frequency === 'once' ? (
                      <span className="text-[11.5px] text-[#86868B]">Única</span>
                    ) : bill.frequency !== 'monthly' ? (
                      <span className="inline-flex items-center gap-1 text-[11.5px] text-[#86868B]">
                        <Repeat className="w-3 h-3" />
                        {FREQUENCY_LABELS[bill.frequency]}
                      </span>
                    ) : null}

                    {getDueBadge()}
                  </div>
                </div>
              </div>

              {/* Valor em Euros */}
              <div className="text-right shrink-0">
                <p
                  className={`text-[17px] sm:text-[18px] font-semibold tabular-nums money-sensitive tracking-[-0.02em] ${
                    isPaid ? 'text-emerald-700' : 'text-[#1D1D1F]'
                  }`}
                >
                  {formatEuro(effectiveAmount)}
                </p>
                {isPaid && bill.isVariable && payment && payment.amountPaid !== bill.amount && (
                  <p className="text-[11px] text-[#86868B] tabular-nums money-sensitive">
                    est. {formatEuro(bill.amount)}
                  </p>
                )}
              </div>
            </div>

            {/* Linha inferior: Quem pagou + IBAN + Evolução + Comprovativo + Editar */}
            <div className="mt-3 pt-2.5 border-t border-black/[0.045] flex items-center justify-between gap-2 flex-wrap">
              <div className="text-[12px] text-[#6E6E73] min-w-0">
                {isPaid && payment ? (
                  <span>
                    <strong className="font-medium text-emerald-700">
                      {bill.isDirectDebit ? 'Debitado' : 'Pago'}
                    </strong>
                    {payment.paidAt ? ` · ${formatDateTime(payment.paidAt)}` : ''}
                    {payment.notes ? ` · ${payment.notes}` : ''}
                  </span>
                ) : bill.notes ? (
                  <span className="truncate block max-w-[240px] sm:max-w-sm text-[#86868B]">
                    {bill.notes}
                  </span>
                ) : (
                  <span className="text-[#86868B]">
                    {bill.isDirectDebit ? 'Débito direto previsto' : 'Por liquidar'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                {bill.paymentReference && (
                  <button
                    type="button"
                    onClick={handleCopyReference}
                    title={`Copiar: ${bill.paymentReference}`}
                    className="h-8 px-2.5 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedRef ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#6E6E73]" />
                        <span className="max-w-[110px] sm:max-w-[150px] truncate">
                          {bill.paymentReference}
                        </span>
                      </>
                    )}
                  </button>
                )}

                {bill.isActive && bill.isVariable && (
                  <button
                    type="button"
                    onClick={() => onOpenHistory(item)}
                    title="Ver evolução dos últimos meses"
                    aria-label={`Ver evolução de ${bill.name}`}
                    className="h-8 w-8 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#6E6E73] hover:text-[#0071E3] inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                  </button>
                )}

                {hasReceipt ? (
                  <button
                    type="button"
                    onClick={() => onPreviewReceipt(item)}
                    className="h-8 px-2.5 rounded-xl bg-[#0071E3]/10 hover:bg-[#0071E3]/15 text-[#0071E3] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {isPdfReceipt ? (
                      <FileText className="w-3.5 h-3.5" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5" />
                    )}
                    <span>Comprovativo</span>
                  </button>
                ) : (
                  !isReadOnly && (
                    <ReceiptUploadButton
                      bill={bill}
                      scope={itemScope}
                      monthKey={monthKey}
                      existingPayment={payment}
                      compact
                    />
                  )
                )}

                {!isReadOnly &&
                  (bill.isActive ? (
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      aria-label={`Editar ${bill.name}`}
                      className="h-8 w-8 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#6E6E73] hover:text-[#1D1D1F] inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    payment && (
                      <button
                        type="button"
                        disabled={toggling}
                        onClick={handleDeleteOrphan}
                        title="Apagar registo antigo"
                        aria-label={`Apagar registo ${bill.name}`}
                        className="h-8 w-8 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {household && (
        <VaultPassphrasePrompt
          open={Boolean(pendingDropFile)}
          mode="encrypt"
          onClose={() => setPendingDropFile(null)}
          onConfirm={(passphrase, remember) => {
            const fileToUpload = pendingDropFile;
            setPendingDropFile(null);
            saveVaultPassphrase(household.id, passphrase, remember);
            if (fileToUpload) {
              void uploadDroppedFile(fileToUpload, passphrase);
            }
          }}
        />
      )}
    </>
  );
}
