interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
}

const SIZE_MAP = {
  sm: { box: 'w-9 h-9 rounded-[11px]', px: 36 },
  md: { box: 'w-14 h-14 rounded-[18px]', px: 56 },
  lg: { box: 'w-[72px] h-[72px] rounded-[22px]', px: 72 },
};

/**
 * Emblema oficial Prism — Cristal 3D sobre obsidiana com refração espectral
 * (mesma assinatura visual do banner principal Prism).
 */
export function AppLogo({ size = 'sm', animated = false }: AppLogoProps) {
  const { box, px } = SIZE_MAP[size];
  const src = `${import.meta.env.BASE_URL}prism-logo-128.png`;

  return (
    <div
      className={`relative ${box} shrink-0 overflow-hidden bg-[#090B14] shadow-lg shadow-sky-500/20 select-none`}
      aria-hidden="true"
    >
      <img
        src={src}
        alt=""
        width={px}
        height={px}
        decoding="async"
        draggable={false}
        className={`w-full h-full object-cover scale-[1.04] block ${
          animated ? 'transition-transform duration-700 hover:scale-[1.1]' : ''
        }`}
      />
      {/* Bezel especular subtil estilo ícone nativo Apple iOS / macOS */}
      <div
        className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/20"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 38%)',
        }}
      />
    </div>
  );
}
