import { useEffect, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowRightLeft, CreditCard, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { BankAccount } from '../../types';
import { AnimatedEuro } from '../ui/AnimatedEuro';
import { BankAccountModal } from './BankAccountModal';
import { BankCardVisual } from './BankCardVisual';
import { CashQuickAdjustModal } from './CashQuickAdjustModal';
import { TransferBetweenCardsModal } from './TransferBetweenCardsModal';

interface BankCardsSectionProps {
  onOpenReceiveMoney: (accountId?: string | null) => void;
}

export function BankCardsSection({ onOpenReceiveMoney }: BankCardsSectionProps) {
  const { household, bankAccounts, bankAccountsLoaded, tx, repo, showToast } = useApp();
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<BankAccount | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [cashModalState, setCashModalState] = useState<{
    account: BankAccount;
    mode: 'add' | 'subtract';
  } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const handleReorderCards = async (fromId: string, toId: string) => {
    if (!household || fromId === toId) return;
    const list = [...bankAccounts];
    const fromIdx = list.findIndex((a) => a.id === fromId);
    const toIdx = list.findIndex((a) => a.id === toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    try {
      await Promise.all(
        list.map((acc, idx) =>
          acc.sortOrder !== idx
            ? repo.saveBankAccount(
                household.id,
                {
                  name: acc.name,
                  bankKey: acc.bankKey,
                  balance: acc.balance,
                  colorFrom: acc.colorFrom,
                  colorTo: acc.colorTo,
                  last4: acc.last4,
                  sortOrder: idx,
                },
                acc.id
              )
            : Promise.resolve(acc.id)
        )
      );
      showToast('Ordem dos cartões atualizada!', 'info');
    } catch {
      showToast('Não foi possível reordenar os cartões.', 'error');
    }
  };

  const seededBanksRef = useRef(false);
  const seededCashRef = useRef(false);

  // 1. Cria automaticamente os 3 cartões bancários iniciais (Novo Banco, Caixa Geral, Revolut)
  useEffect(() => {
    if (!household?.id || !bankAccountsLoaded || bankAccounts.length > 0 || seededBanksRef.current) {
      return;
    }
    const seedKey = `radar_seeded_banks_v1_${household.id}`;
    try {
      if (localStorage.getItem(seedKey) === '1') return;
      seededBanksRef.current = true;
      localStorage.setItem(seedKey, '1');
    } catch {
      seededBanksRef.current = true;
    }
    void repo.seedDefaultBankAccounts(household.id).catch((err) => {
      console.error('Erro ao inicializar cartões bancários:', err);
    });
  }, [household?.id, bankAccountsLoaded, bankAccounts.length, repo]);

  // 2. Cria automaticamente a Carteira (Dinheiro físico) ao lado dos cartões na 1.ª abertura
  useEffect(() => {
    if (!household?.id || !bankAccountsLoaded || seededCashRef.current) return;
    const hasCash = bankAccounts.some((a) => a.bankKey === 'cash');
    if (hasCash) return;

    const cashSeedKey = `radar_seeded_cash_v1_${household.id}`;
    try {
      if (localStorage.getItem(cashSeedKey) === '1') return;
      seededCashRef.current = true;
      localStorage.setItem(cashSeedKey, '1');
    } catch {
      seededCashRef.current = true;
    }

    void repo
      .saveBankAccount(household.id, {
        name: 'Carteira',
        bankKey: 'cash',
        balance: 0,
        colorFrom: '#3B2E26',
        colorTo: '#171210',
        last4: '',
        sortOrder: 10,
      })
      .catch((err) => {
        console.error('Erro ao criar carteira de dinheiro:', err);
      });
  }, [household?.id, bankAccountsLoaded, bankAccounts, repo]);

  if (!household) return null;

  const totalBalance = bankAccounts.reduce((sum, acc) => sum + acc.balance, 0);

  const handleQuickAdd20 = async (acc: BankAccount) => {
    try {
      await repo.adjustBankAccountBalance(household.id, acc.id, 20);
      showToast(`+20,00 € adicionados à ${acc.name}!`, 'success', {
        label: 'Desfazer',
        onClick: async () => {
          await repo.adjustBankAccountBalance(household.id, acc.id, -20);
          showToast('+20,00 € anulados.', 'info');
        },
      });
    } catch (err) {
      console.error(err);
      showToast('Não foi possível adicionar 20 €.', 'error');
    }
  };

  // Grelha adaptativa: 2x2 no tablet, 4 lado a lado no desktop quando há 4 (3 bancos + Carteira)
  const gridColsClass =
    bankAccounts.length >= 4
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : 'grid-cols-1 sm:grid-cols-3';

  return (
    <>
      <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                  {tx('Cards & Wallet', 'Cartões & Carteira')}
                </h2>
                <span className="text-[12px] font-semibold tint-emerald px-2.5 py-0.5 rounded-full">
                  Total: <AnimatedEuro value={totalBalance} />
                </span>
              </div>
              <p className="text-[12px] text-[#6E6E73]">
                {tx(
                  'Bank accounts + cash in hand · All synced',
                  'Contas bancárias + dinheiro físico em mão · Tudo sincronizado'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenReceiveMoney(bankAccounts[0]?.id ?? null)}
              className="h-8 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[12.5px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>{tx('Receive / MB WAY', 'Receber / MB WAY')}</span>
            </button>

            {bankAccounts.length >= 2 && (
              <button
                type="button"
                onClick={() => setTransferOpen(true)}
                title={tx(
                  'Transfer between cards or withdraw to Cash Wallet',
                  'Transferir entre os teus cartões ou levantar para a Carteira'
                )}
                className="h-8 px-2.5 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[12.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-[#0071E3]" />
                <span className="hidden sm:inline">{tx('Transfer', 'Transferir')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setAccountToEdit(null);
                setAccountModalOpen(true);
              }}
              title={tx('Add another card or account', 'Adicionar outro cartão ou conta')}
              className="h-8 px-2.5 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#6E6E73] hover:text-[#1D1D1F] text-[12.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{tx('Card', 'Cartão')}</span>
            </button>
          </div>
        </div>

        {/* Grelha visual Apple Wallet (arrasta para reordenar) */}
        <div className={`grid ${gridColsClass} gap-3`}>
          {bankAccounts.map((acc) => {
            const isCash = acc.bankKey === 'cash';
            const isOver = dragOverId === acc.id && dragId !== acc.id;
            return (
              <div
                key={acc.id}
                draggable
                onDragStart={() => setDragId(acc.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverId !== acc.id) setDragOverId(acc.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === acc.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragId) void handleReorderCards(dragId, acc.id);
                  setDragId(null);
                  setDragOverId(null);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setDragOverId(null);
                }}
                className={`rounded-[24px] transition-all ${
                  dragId === acc.id ? 'opacity-50 scale-[0.98]' : ''
                } ${isOver ? 'ring-2 ring-[#0071E3] ring-offset-2 ring-offset-transparent' : ''}`}
              >
                <BankCardVisual
                  account={acc}
                  onEdit={() => {
                    setAccountToEdit(acc);
                    setAccountModalOpen(true);
                  }}
                  onReceiveMoney={!isCash ? () => onOpenReceiveMoney(acc.id) : undefined}
                  onCashAdd={isCash ? () => setCashModalState({ account: acc, mode: 'add' }) : undefined}
                  onCashSubtract={
                    isCash ? () => setCashModalState({ account: acc, mode: 'subtract' }) : undefined
                  }
                  onCashQuick20={isCash ? () => void handleQuickAdd20(acc) : undefined}
                />
              </div>
            );
          })}
        </div>
      </section>

      <BankAccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        accountToEdit={accountToEdit}
      />

      <TransferBetweenCardsModal open={transferOpen} onClose={() => setTransferOpen(false)} />

      <CashQuickAdjustModal
        open={Boolean(cashModalState)}
        account={cashModalState?.account ?? null}
        initialMode={cashModalState?.mode ?? 'add'}
        onClose={() => setCashModalState(null)}
      />
    </>
  );
}
