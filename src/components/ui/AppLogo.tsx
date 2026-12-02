import { useId } from 'react';

interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
}

const SIZE_MAP = {
  sm: 'w-9 h-9 rounded-[11px]',
  md: 'w-14 h-14 rounded-[18px]',
  lg: 'w-[72px] h-[72px] rounded-[22px]',
};

/**
 * Emblema oficial Prism — Cristal geométrico sobre vidro obsidiana que refrata
 * um feixe de luz nos 4 espectros das áreas principais (Finanças, Agenda, Saúde e Rotina).
 */
export function AppLogo({ size = 'sm', animated = false }: AppLogoProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      className={`relative ${SIZE_MAP[size]} shrink-0 overflow-hidden shadow-lg shadow-[#38BDF8]/25 ring-1 ring-white/20 select-none`}
      style={{
        background: 'linear-gradient(145deg, #0C0F1E 0%, #131936 52%, #090B14 100%)',
      }}
      aria-hidden="true"
    >
      {/* Halo prismático subtil */}
      <div
        className={`pointer-events-none absolute inset-0 ${animated ? 'animate-pulse' : ''}`}
        style={{
          background:
            'radial-gradient(80% 70% at 62% 46%, rgba(56,189,248,0.28) 0%, rgba(129,140,248,0.16) 45%, transparent 78%)',
        }}
      />

      {/* Brilho especular superior estilo iOS App Icon */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(100% 68% at 28% 0%, rgba(255,255,255,0.26) 0%, transparent 60%)',
        }}
      />

      <svg viewBox="0 0 100 100" className="w-full h-full relative z-10" fill="none">
        <defs>
          <linearGradient id={`pIn-${uid}`} x1="4" y1="58" x2="36" y2="49" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id={`pC-${uid}`} x1="60" y1="44" x2="96" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id={`pI-${uid}`} x1="61" y1="47.5" x2="96" y2="45" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#818CF8" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#818CF8" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id={`pP-${uid}`} x1="63" y1="51" x2="96" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F472B6" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#F472B6" stopOpacity="0.12" />
          </linearGradient>
          <linearGradient id={`pE-${uid}`} x1="64" y1="54.5" x2="96" y2="67" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0.12" />
          </linearGradient>
          <linearGradient id={`pFL-${uid}`} x1="50" y1="19" x2="25" y2="75" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.46" />
            <stop offset="60%" stopColor="#38BDF8" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.14" />
          </linearGradient>
          <linearGradient id={`pFR-${uid}`} x1="50" y1="19" x2="77" y2="75" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C7D2FE" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#818CF8" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0.14" />
          </linearGradient>
          <linearGradient id={`pS-${uid}`} x1="22" y1="19" x2="78" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="48%" stopColor="#7DD3FC" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#A78BFA" stopOpacity="0.88" />
          </linearGradient>
        </defs>

        {/* Feixe de entrada */}
        <path d="M5 57.5 L36.5 48.5" stroke={`url(#pIn-${uid})`} strokeWidth="3.2" strokeLinecap="round" />

        {/* 4 raios refratados (Finanças · Agenda · Saúde · Rotina) */}
        <path d="M59.5 44.2 L95.5 34.4" stroke={`url(#pC-${uid})`} strokeWidth="3" strokeLinecap="round" />
        <path d="M61 47.6 L95.5 45.2" stroke={`url(#pI-${uid})`} strokeWidth="3" strokeLinecap="round" />
        <path d="M62.5 51 L95.5 56.2" stroke={`url(#pP-${uid})`} strokeWidth="3" strokeLinecap="round" />
        <path d="M64 54.4 L95.5 67.2" stroke={`url(#pE-${uid})`} strokeWidth="3" strokeLinecap="round" />

        {/* Facetas de cristal do prisma */}
        <polygon points="50,18.5 22,75 50,66" fill={`url(#pFL-${uid})`} />
        <polygon points="50,18.5 78,75 50,66" fill={`url(#pFR-${uid})`} />
        <polygon points="22,75 78,75 50,66" fill="#FFFFFF" fillOpacity="0.08" />

        {/* Núcleo interno de dispersão */}
        <polygon points="36,48.5 61.5,43.8 64.5,54.8" fill="#FFFFFF" fillOpacity="0.16" />

        {/* Arestas luminosas */}
        <polygon
          points="50,18.5 78,75 22,75"
          stroke={`url(#pS-${uid})`}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <line x1="50" y1="18.5" x2="50" y2="66" stroke="#FFFFFF" strokeOpacity="0.46" strokeWidth="1.4" />
        <line x1="50" y1="66" x2="22" y2="75" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.2" />
        <line x1="50" y1="66" x2="78" y2="75" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.2" />
        <circle cx="50" cy="18.5" r="2.2" fill="#FFFFFF" fillOpacity="0.95" />
      </svg>
    </div>
  );
}
