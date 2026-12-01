import { CreditCard } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro } from '../../lib/format';
import { BANK_VISUAL_THEMES, BankBrandMark } from './BankCardVisual';

interface CardSelectorProps {
  value: string | null;
  onChange: (accountId: string | null) => void;
  label?: string;
  noneLabel?: string;
}

export function CardSelector({
  value,
  onChange,
  label = 'Cartão utilizado',
  noneLabel = 'Sem cartão',
}: CardSelectorProps) {
  const { bankAccounts } = useApp();

  if (bankAccounts.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <label className="block text-[12px] font-medium text-[#6E6E73] ml-1">{label}</label>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onChange(null)}
          className={`px-3 py-2 rounded-xl text-[12.5px] font-medium inline-flex items-center gap-1.5 border transition-all cursor-pointer ${
            !value
              ? 'bg-[#1D1D1F] text-white border-[#1D1D1F] shadow-xs'
              : 'bg-[#F5F5F7] text-[#6E6E73] border-transparent hover:bg-[#ECECF0]'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5 opacity-70" />
          <span>{noneLabel}</span>
        </button>

        {bankAccounts.map((acc) => {
          const selected = value === acc.id;
          const theme = BANK_VISUAL_THEMES[acc.bankKey] ?? BANK_VISUAL_THEMES.other;
          return (
            <button
              key={acc.id}
              type="button"
              onClick={() => onChange(acc.id)}
              className={`px-3 py-2 rounded-xl text-[12.5px] font-medium inline-flex items-center gap-2 border transition-all cursor-pointer ${
                selected
                  ? 'text-white border-transparent shadow-sm'
                  : 'bg-[#F5F5F7] text-[#1D1D1F] border-transparent hover:bg-[#ECECF0]'
              }`}
              style={selected ? { background: theme.background } : undefined}
            >
              <BankBrandMark bankKey={acc.bankKey} size="xs" tintedBg={!selected} />
              <span>{acc.name}</span>
              <span
                className={`text-[11px] tabular-nums money-sensitive ${
                  selected ? 'text-white/85' : 'text-[#6E6E73]'
                }`}
              >
                {formatEuro(acc.balance)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
