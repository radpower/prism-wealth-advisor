import { CheckCircle2, Plus, Receipt } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MonthlyBillItem, StatusFilter } from '../../types';
import { BillCard } from './BillCard';

interface BillListProps {
  items: MonthlyBillItem[];
  monthKey: string;
  statusFilter: StatusFilter;
  hasAnyInMonth: boolean;
  onEdit: (item: MonthlyBillItem) => void;
  onRequestVariablePay: (item: MonthlyBillItem) => void;
  onPreviewReceipt: (item: MonthlyBillItem) => void;
  onOpenHistory: (item: MonthlyBillItem) => void;
  onOpenNewBill: () => void;
  onResetFilters: () => void;
}

export function BillList({
  items,
  monthKey,
  statusFilter,
  hasAnyInMonth,
  onEdit,
  onRequestVariablePay,
  onPreviewReceipt,
  onOpenHistory,
  onOpenNewBill,
  onResetFilters,
}: BillListProps) {
  const { tx } = useApp();
  if (items.length === 0) {
    if (!hasAnyInMonth) {
      return (
        <div className="apple-card rounded-[26px] p-10 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F5F5F7] text-[#86868B] flex items-center justify-center mb-3">
            <Receipt className="w-6 h-6" />
          </div>
          <h3 className="text-[16px] font-semibold text-[#1D1D1F]">
            {tx('No expenses logged this month', 'Sem despesas registadas neste mês')}
          </h3>
          <p className="text-[13.5px] text-[#6E6E73] mt-1 max-w-xs mx-auto">
            {tx(
              'Add a paid purchase (e.g. Pharmacy) or an upcoming bill to track your month.',
              'Adiciona uma compra já paga (ex: Farmácia) ou uma conta a pagar para acompanhar o teu mês.'
            )}
          </p>
          <button
            type="button"
            onClick={onOpenNewBill}
            className="mt-5 px-5 py-2.5 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[14px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{tx('New Expense', 'Nova Despesa')}</span>
          </button>
        </div>
      );
    }

    if (statusFilter === 'pending') {
      return (
        <div className="apple-card rounded-[26px] p-9 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-[16px] font-semibold text-[#1D1D1F]">
            {tx('All caught up!', 'Tudo em dia!')}
          </h3>
          <p className="text-[13.5px] text-[#6E6E73] mt-1">
            {tx('No pending bills match the active filters.', 'Não há nenhuma conta pendente para os filtros selecionados.')}
          </p>
        </div>
      );
    }

    return (
      <div className="apple-card rounded-[26px] p-9 text-center">
        <p className="text-[14.5px] font-medium text-[#1D1D1F]">
          {tx('No bills match the current filters.', 'Nenhuma conta corresponde aos filtros atuais.')}
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-3 text-[13.5px] font-medium text-[#0071E3] hover:underline cursor-pointer"
        >
          {tx('Clear filters', 'Limpar filtros')}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const key = `${
          item.scope?.kind === 'private' ? item.scope.ownerUid : 'shared'
        }_${item.bill.id}`;
        return (
          <BillCard
            key={key}
            item={item}
            monthKey={monthKey}
            onEdit={onEdit}
            onRequestVariablePay={onRequestVariablePay}
            onPreviewReceipt={onPreviewReceipt}
            onOpenHistory={onOpenHistory}
          />
        );
      })}
    </div>
  );
}
