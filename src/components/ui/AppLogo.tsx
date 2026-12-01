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
 * Emblema oficial do Radar de Contas — Squircle estilo Apple com anéis orbitais,
 * feixe luminoso e pulso esmeralda ao vivo.
 */
export function AppLogo({ size = 'sm', animated = false }: AppLogoProps) {
  return (
    <div
      className={`relative ${SIZE_MAP[size]} shrink-0 overflow-hidden shadow-lg shadow-[#0071E3]/30 ring-1 ring-white/20 select-none`}
      style={{
        background:
          'linear-gradient(145deg, #0F172A 0%, #0047B3 48%, #0A84FF 100%)',
      }}
      aria-hidden="true"
    >
      {/* Brilho especular superior estilo iOS App Icon */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(100% 70% at 30% 0%, rgba(255,255,255,0.32) 0%, transparent 62%)',
        }}
      />

      <svg viewBox="0 0 100 100" className="w-full h-full relative z-10" fill="none">
        <defs>
          <linearGradient id="radarBeam" x1="50" y1="50" x2="82" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="beaconGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Anéis orbitais de precisão */}
        <circle cx="50" cy="50" r="35" stroke="white" strokeOpacity="0.18" strokeWidth="2.4" />
        <circle cx="50" cy="50" r="23" stroke="white" strokeOpacity="0.32" strokeWidth="2.4" />
        <circle cx="50" cy="50" r="11" stroke="white" strokeOpacity="0.55" strokeWidth="2.4" />

        {/* Feixe de radar (com rotação suave opcional no ecrã de PIN/Login) */}
        <g className={animated ? 'origin-center animate-radar-spin' : ''}>
          <path d="M50 50 L76 26 A35 35 0 0 1 85 50 Z" fill="url(#radarBeam)" />
          <line
            x1="50"
            y1="50"
            x2="75"
            y2="27"
            stroke="white"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>

        {/* Núcleo luminoso */}
        <circle cx="50" cy="50" r="5" fill="white" />

        {/* Sinalizador esmeralda ativo */}
        <circle cx="69" cy="34" r="9" fill="url(#beaconGlow)" />
        <circle cx="69" cy="34" r="4" fill="#34D399" stroke="white" strokeWidth="1.6" />
      </svg>
    </div>
  );
}
