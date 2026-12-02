import { Minus, Pencil, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { BankAccount, BankKey } from '../../types';
import { AnimatedEuro } from '../ui/AnimatedEuro';

export interface BankVisualTheme {
  displayBrand: string;
  subLabel: string;
  background: string;
  accentGlow: string;
  chipTone: 'gold' | 'silver';
  network: 'visa' | 'mastercard' | 'none';
  hasMultibanco?: boolean;
}

export const BANK_VISUAL_THEMES: Record<BankKey, BankVisualTheme> = {
  novobanco: {
    displayBrand: 'novobanco',
    subLabel: 'Débito · Multibanco',
    background: 'linear-gradient(135deg, #008A5E 0%, #006143 52%, #003525 100%)',
    accentGlow:
      'radial-gradient(85% 95% at 92% 8%, rgba(163, 230, 53, 0.24) 0%, transparent 58%)',
    chipTone: 'gold',
    network: 'visa',
    hasMultibanco: true,
  },
  cgd: {
    displayBrand: 'Caixa Geral',
    subLabel: 'CGD · Multibanco',
    background: 'linear-gradient(135deg, #0066BD 0%, #004388 52%, #00234D 100%)',
    accentGlow:
      'radial-gradient(90% 90% at 95% 12%, rgba(56, 189, 248, 0.30) 0%, transparent 56%)',
    chipTone: 'silver',
    network: 'visa',
    hasMultibanco: true,
  },
  revolut: {
    displayBrand: 'Revolut',
    subLabel: 'Standard · Metal',
    background: 'linear-gradient(135deg, #11131A 0%, #1C1F2E 48%, #2C254E 100%)',
    accentGlow:
      'radial-gradient(90% 95% at 88% 10%, rgba(139, 92, 246, 0.32) 0%, rgba(56, 189, 248, 0.12) 42%, transparent 68%)',
    chipTone: 'silver',
    network: 'mastercard',
  },
  millennium: {
    displayBrand: 'Millennium',
    subLabel: 'bcp · Multibanco',
    background: 'linear-gradient(135deg, #CE1448 0%, #940C32 55%, #52071D 100%)',
    accentGlow:
      'radial-gradient(85% 90% at 92% 10%, rgba(251, 113, 133, 0.28) 0%, transparent 60%)',
    chipTone: 'gold',
    network: 'mastercard',
    hasMultibanco: true,
  },
  santander: {
    displayBrand: 'Santander',
    subLabel: 'Débito · Multibanco',
    background: 'linear-gradient(135deg, #E60000 0%, #AD0000 55%, #660000 100%)',
    accentGlow:
      'radial-gradient(85% 90% at 90% 8%, rgba(254, 202, 202, 0.22) 0%, transparent 55%)',
    chipTone: 'gold',
    network: 'visa',
    hasMultibanco: true,
  },
  activobank: {
    displayBrand: 'ActivoBank',
    subLabel: 'Conta Digital',
    background: 'linear-gradient(135deg, #0075C4 0%, #004E94 55%, #002C61 100%)',
    accentGlow:
      'radial-gradient(85% 90% at 92% 10%, rgba(125, 211, 252, 0.32) 0%, transparent 58%)',
    chipTone: 'silver',
    network: 'mastercard',
    hasMultibanco: true,
  },
  moey: {
    displayBrand: 'moey!',
    subLabel: 'Digital · MB WAY',
    background: 'linear-gradient(135deg, #00BEA8 0%, #00857C 55%, #004A46 100%)',
    accentGlow:
      'radial-gradient(85% 90% at 90% 10%, rgba(153, 246, 228, 0.28) 0%, transparent 58%)',
    chipTone: 'silver',
    network: 'mastercard',
  },
  cash: {
    displayBrand: 'Carteira',
    subLabel: 'Dinheiro físico',
    background: 'linear-gradient(135deg, #3B2E26 0%, #261E19 52%, #171210 100%)',
    accentGlow:
      'radial-gradient(88% 92% at 90% 10%, rgba(245, 158, 11, 0.28) 0%, transparent 60%)',
    chipTone: 'gold',
    network: 'none',
  },
  other: {
    displayBrand: 'Cartão',
    subLabel: 'Conta bancária',
    background: 'linear-gradient(135deg, #4F46E5 0%, #3730A3 55%, #1E1B4B 100%)',
    accentGlow:
      'radial-gradient(85% 90% at 90% 10%, rgba(165, 180, 252, 0.28) 0%, transparent 58%)',
    chipTone: 'silver',
    network: 'visa',
  },
};

/**
 * Emblemas vetoriais SVG nítidos e sem fundos brancos cortados para cada banco português + Revolut.
 * Renderizam instantaneamente (0ms) em qualquer resolução Retina / Dark Mode.
 */
function BankVectorSvg({ bankKey, className }: { bankKey: BankKey; className: string }) {
  switch (bankKey) {
    case 'novobanco':
      // Ondas fluidas inspiradas no símbolo do novobanco
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path
            d="M4 13.5C8.5 8 14 8 18.5 13.5C22.2 18 25.5 18 28 14.5"
            stroke="#A3E635"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M4 19.5C8.5 14 14 14 18.5 19.5C22.2 24 25.5 24 28 20.5"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'cgd':
      // Emblema geométrico Caixa (arco + esfera luminosa)
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path
            d="M22.8 11.2A8.8 8.8 0 1 0 22.8 20.8"
            stroke="#FFFFFF"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <circle cx="17.5" cy="16" r="3.1" fill="#38BDF8" />
        </svg>
      );

    case 'revolut':
      // Símbolo vetorial geométrico Revolut "R"
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M20.91 6.46C20.91 2.9 18.02 0 14.47 0H4v4.06h10.22c1.38 0 2.5 1.12 2.5 2.5s-1.12 2.5-2.5 2.5H9.26v4.06h3.58L17.9 24h4.7L17.32 12.82c2.14-.98 3.59-3.15 3.59-6.36ZM4 6.13V24h4.14V6.13H4Z" />
        </svg>
      );

    case 'millennium':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path
            d="M6 23V9l5.5 8.5L17 9l5.5 8.5L26 12v11"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'santander':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path
            d="M16 5c2.2 3.2 2.2 5.8 0 8.5-2.2 2.7-2.2 5.3 0 8.5M10 11c1.8 2.6 1.8 4.8 0 7-1.8 2.2-1.8 4.4 0 7M22 11c1.8 2.6 1.8 4.8 0 7-1.8 2.2-1.8 4.4 0 7"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'activobank':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path
            d="M7 23L16 7l9 16M11 18h10"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'moey':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <circle cx="11" cy="16" r="5" stroke="#FFFFFF" strokeWidth="2.8" />
          <circle cx="21" cy="16" r="5" stroke="#99F6E4" strokeWidth="2.8" />
        </svg>
      );

    case 'cash':
      // Ícone vetorial de carteira de pele física
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <rect
            x="4"
            y="8"
            width="24"
            height="17"
            rx="4"
            stroke="#FDE68A"
            strokeWidth="2.4"
          />
          <path
            d="M19 16.5h9v-3h-9a1.5 1.5 0 0 0 0 3Z"
            fill="#F59E0B"
            stroke="#FDE68A"
            strokeWidth="1.6"
          />
          <circle cx="21.5" cy="15" r="1" fill="#FFFFFF" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <rect x="4" y="8" width="24" height="16" rx="3.5" stroke="#FFFFFF" strokeWidth="2.5" />
          <path d="M4 13.5h24" stroke="#FFFFFF" strokeWidth="2.5" />
        </svg>
      );
  }
}

/** Emblema vetorial nítido do banco (usado nos cartões, seletores e etiquetas) */
export function BankBrandMark({
  bankKey,
  size = 'md',
  tintedBg = false,
}: {
  bankKey: BankKey;
  size?: 'xs' | 'sm' | 'md';
  /** Quando usado fora do cartão (ex: num botão cinzento), aplica a cor oficial do banco no fundo */
  tintedBg?: boolean;
}) {
  const theme = BANK_VISUAL_THEMES[bankKey] ?? BANK_VISUAL_THEMES.other;

  const boxClass =
    size === 'xs'
      ? 'w-5 h-5 rounded-[6px] p-[3px]'
      : size === 'sm'
      ? 'w-7 h-7 rounded-lg p-1'
      : 'w-9 h-9 rounded-[11px] p-1.5';

  return (
    <div
      className={`${boxClass} shrink-0 flex items-center justify-center text-white ring-1 ring-white/20 backdrop-blur-xs`}
      style={{
        background: tintedBg ? theme.background : 'rgba(255, 255, 255, 0.14)',
      }}
    >
      <BankVectorSvg bankKey={bankKey} className="w-full h-full" />
    </div>
  );
}

/** Chip EMV metálico realista estilo cartão bancário físico */
function EmvChip({ tone }: { tone: 'gold' | 'silver' }) {
  const gradId = tone === 'gold' ? 'emvGold' : 'emvSilver';
  return (
    <svg viewBox="0 0 44 32" className="w-9 h-[26px] shrink-0 drop-shadow-xs" aria-hidden="true">
      <defs>
        <linearGradient id="emvGold" x1="0" y1="0" x2="44" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#D4A24C" />
          <stop offset="100%" stopColor="#A16F24" />
        </linearGradient>
        <linearGradient id="emvSilver" x1="0" y1="0" x2="44" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F1F5F9" />
          <stop offset="50%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
      <rect width="44" height="32" rx="6" fill={`url(#${gradId})`} />
      <path
        d="M15 0 V32 M29 0 V32 M0 11 H15 M29 11 H44 M0 21 H15 M29 21 H44 M15 16 H29"
        stroke="rgba(0,0,0,0.28)"
        strokeWidth="1.2"
      />
      <rect
        x="0.75"
        y="0.75"
        width="42.5"
        height="30.5"
        rx="5.5"
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1"
      />
    </svg>
  );
}

/** Logótipo da rede do cartão (Mastercard / Visa) */
function CardNetworkBadge({ network }: { network: 'visa' | 'mastercard' | 'none' }) {
  if (network === 'mastercard') {
    return (
      <div className="flex items-center shrink-0" aria-label="Mastercard">
        <span className="w-5 h-5 rounded-full bg-[#EB001B] opacity-95 inline-block" />
        <span className="w-5 h-5 rounded-full bg-[#F79E1B] opacity-90 -ml-2 inline-block mix-blend-screen" />
      </div>
    );
  }
  if (network === 'visa') {
    return (
      <span
        className="font-display text-[14px] font-extrabold italic tracking-[-0.03em] text-white/95 select-none leading-none"
        aria-label="Visa"
      >
        VISA
      </span>
    );
  }
  return null;
}

interface BankCardVisualProps {
  account: BankAccount;
  onEdit?: () => void;
  onReceiveMoney?: () => void;
  onCashAdd?: () => void;
  onCashSubtract?: () => void;
  onCashQuick20?: () => void;
  compact?: boolean;
}

/**
 * Cartão bancário realista estilo Apple Wallet (Novo Banco, Caixa Geral, Revolut e Carteira física)
 */
export function BankCardVisual({
  account,
  onEdit,
  onReceiveMoney,
  onCashAdd,
  onCashSubtract,
  onCashQuick20,
  compact = false,
}: BankCardVisualProps) {
  const { tx } = useApp();
  const theme = BANK_VISUAL_THEMES[account.bankKey] ?? BANK_VISUAL_THEMES.other;
  const isCashWallet = account.bankKey === 'cash';

  return (
    <div
      onClick={onEdit}
      role={onEdit ? 'button' : undefined}
      tabIndex={onEdit ? 0 : undefined}
      onKeyDown={
        onEdit
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onEdit();
              }
            }
          : undefined
      }
      className={`bank-card-3d group relative rounded-[22px] text-white overflow-hidden select-none flex flex-col justify-between ${
        compact ? 'p-4 min-h-[146px]' : 'p-4 sm:p-5 min-h-[172px]'
      } ${onEdit ? 'cursor-pointer' : ''}`}
      style={{ background: theme.background }}
    >
      {/* Brilho radial atmosférico da marca */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: theme.accentGlow }}
      />

      {/* Linhas subtis de cartão metálico */}
      <svg
        viewBox="0 0 300 180"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.07]"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <circle cx="265" cy="25" r="95" fill="none" stroke="white" strokeWidth="1.5" />
        <circle cx="265" cy="25" r="65" fill="none" stroke="white" strokeWidth="1.2" />
        <path d="M-20 160 Q 120 85 320 135" fill="none" stroke="white" strokeWidth="1.5" />
      </svg>

      {/* Reflexo especular deslizante no hover */}
      <div className="bank-card-sheen pointer-events-none absolute inset-0" />

      {/* Borda interior luminosa estilo Apple Card (ou pesponto subtil na Carteira de pele) */}
      {isCashWallet ? (
        <div className="pointer-events-none absolute inset-[6px] rounded-[17px] border border-dashed border-amber-200/20" />
      ) : null}
      <div className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-inset ring-white/20" />

      {/* LINHA SUPERIOR: Emblema vetorial + Nome + NFC + Editar */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <BankBrandMark bankKey={account.bankKey} size="md" />
          <div className="min-w-0">
            <p className="font-display text-[15px] font-semibold tracking-[-0.015em] text-white truncate leading-tight">
              {account.name}
            </p>
            <p className="text-[10.5px] font-medium text-white/65 truncate leading-tight mt-0.5">
              {theme.subLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isCashWallet && (
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 text-white/55"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M8.5 8.5a5 5 0 0 1 0 7" />
              <path d="M12 6a8.5 8.5 0 0 1 0 12" />
              <path d="M15.5 3.5a12 12 0 0 1 0 17" />
            </svg>
          )}

          {onEdit && (
            <span
              title="Editar saldo / detalhes"
              className="w-7 h-7 rounded-full bg-white/14 group-hover:bg-white/25 flex items-center justify-center transition-colors backdrop-blur-xs"
            >
              <Pencil className="w-3.5 h-3.5 text-white" />
            </span>
          )}
        </div>
      </div>

      {/* LINHA CENTRAL: Chip EMV metálico + Saldo com tipografia limpa */}
      <div className="relative z-10 flex items-center justify-between gap-3 my-3">
        {theme.network !== 'none' ? (
          <EmvChip tone={theme.chipTone} />
        ) : (
          <span className="text-[11px] font-semibold uppercase tracking-widest px-2 py-1 rounded-lg bg-amber-400/15 text-amber-200 border border-amber-300/20">
            {tx('Cash & €', 'Notas & €')}
          </span>
        )}

        <div className="text-right min-w-0">
          <p className="text-[10px] uppercase tracking-[0.12em] text-white/60 font-medium">
            {isCashWallet ? tx('On hand', 'Em mão') : tx('Current balance', 'Saldo atual')}
          </p>
          <p
            className={`text-[22px] xl:text-[24px] font-semibold tracking-[-0.025em] leading-tight mt-0.5 ${
              account.balance < 0 ? 'text-red-200' : 'text-white'
            }`}
          >
            <AnimatedEuro value={account.balance} />
          </p>
        </div>
      </div>

      {/* LINHA INFERIOR: Controlos rápidos da Carteira (+20€, +, -) OU Dígitos + Rede dos cartões */}
      {isCashWallet && (onCashAdd || onCashSubtract || onCashQuick20) ? (
        <div className="relative z-10 flex items-center justify-between gap-1.5 pt-1">
          <div className="flex items-center gap-1.5">
            {onCashSubtract && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCashSubtract();
                }}
                title={tx('Take cash from wallet', 'Tirar dinheiro da carteira')}
                aria-label={tx('Take cash from wallet', 'Tirar dinheiro da carteira')}
                className="h-7 px-2.5 rounded-full bg-white/14 hover:bg-red-500/35 text-white text-[11.5px] font-semibold inline-flex items-center gap-1 backdrop-blur-xs transition-colors cursor-pointer"
              >
                <Minus className="w-3 h-3" strokeWidth={2.6} />
                <span>{tx('Take', 'Tirar')}</span>
              </button>
            )}
            {onCashAdd && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCashAdd();
                }}
                title={tx('Add cash to wallet', 'Por dinheiro na carteira')}
                aria-label={tx('Add cash to wallet', 'Por dinheiro na carteira')}
                className="h-7 px-2.5 rounded-full bg-white/14 hover:bg-emerald-500/35 text-white text-[11.5px] font-semibold inline-flex items-center gap-1 backdrop-blur-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" strokeWidth={2.6} />
                <span>{tx('Add', 'Por')}</span>
              </button>
            )}
          </div>

          {onCashQuick20 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCashQuick20();
              }}
              title={tx('Quickly add +20 € to wallet', 'Adicionar rapidamente +20 € à carteira')}
              className="h-7 px-2.5 rounded-full bg-amber-400/25 hover:bg-amber-400/40 text-amber-100 border border-amber-300/30 text-[11px] font-bold tabular-nums inline-flex items-center gap-0.5 backdrop-blur-xs transition-all active:scale-95 cursor-pointer shrink-0"
            >
              +20 €
            </button>
          )}
        </div>
      ) : (
        <div className="relative z-10 flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-mono tracking-widest text-white/70 truncate">
              {account.last4 ? `•••• ${account.last4}` : '•••• ••••'}
            </span>
            {theme.hasMultibanco && (
              <span className="text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded bg-white/14 text-white/90">
                MB
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onReceiveMoney && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onReceiveMoney();
                }}
                title={tx(`Add money / MB WAY to ${account.name}`, `Adicionar dinheiro / MB WAY em ${account.name}`)}
                className="h-7 px-2.5 rounded-full bg-white/16 hover:bg-white/28 text-white text-[11px] font-semibold inline-flex items-center gap-1 backdrop-blur-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" strokeWidth={2.5} />
                <span>{tx('In', 'Entrar')}</span>
              </button>
            )}
            <CardNetworkBadge network={theme.network} />
          </div>
        </div>
      )}
    </div>
  );
}
