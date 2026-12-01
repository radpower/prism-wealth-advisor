import { useEffect, useMemo, useState } from 'react';
import { detectBrandFromName, getBrandLogoCandidates } from '../../lib/brandLogos';
import { CategoryIcon } from './Icon';

interface BrandAvatarProps {
  billName: string;
  categoryIcon?: string;
  categoryColor?: string;
  size?: 'sm' | 'md';
}

export function BrandAvatar({
  billName,
  categoryIcon = 'Tag',
  categoryColor = '#64748B',
  size = 'md',
}: BrandAvatarProps) {
  const brand = useMemo(() => detectBrandFromName(billName), [billName]);
  const candidates = useMemo(() => (brand ? getBrandLogoCandidates(brand) : []), [brand]);
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    setCandidateIdx(0);
    setImgLoaded(false);
  }, [brand?.id]);

  const dimClass = size === 'sm' ? 'w-8 h-8 rounded-[10px]' : 'w-10 h-10 rounded-[13px]';
  const iconClass = size === 'sm' ? 'w-4 h-4' : 'w-4.5 h-4.5';

  if (brand) {
    const active = candidates[candidateIdx];
    const badgeBg =
      active?.kind === 'svg' && brand.darkBadgeBg
        ? '#141418'
        : '#FFFFFF';

    const imgPaddingClass =
      active?.kind === 'svg'
        ? size === 'sm'
          ? 'p-1.5'
          : 'p-2'
        : size === 'sm'
        ? 'p-1'
        : 'p-1.5';

    return (
      <span
        title={brand.label}
        className={`relative ${dimClass} aspect-square shrink-0 inline-flex items-center justify-center overflow-hidden border border-black/[0.08] dark:border-white/15 shadow-xs select-none`}
        style={{
          backgroundColor: imgLoaded && active ? badgeBg : brand.color,
        }}
      >
        {/* Monograma nítido sempre visível enquanto carrega ou caso a imagem falhe */}
        <span
          aria-hidden={imgLoaded && Boolean(active)}
          className={`font-bold text-white leading-none tracking-tight transition-opacity duration-150 ${
            size === 'sm' ? 'text-[10.5px]' : 'text-[12px]'
          } ${imgLoaded && active ? 'opacity-0' : 'opacity-100'}`}
        >
          {brand.monogram}
        </span>

        {active && (
          <img
            key={active.url}
            src={active.url}
            alt={brand.label}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={(e) => {
              const nw = e.currentTarget.naturalWidth;
              const nh = e.currentTarget.naturalHeight;
              // Rejeita favicons minúsculos/genéricos (<= 24px como globo Google 16px ou ícones desfocados)
              if (active.kind === 'favicon' && (nw <= 24 || nh <= 24)) {
                setImgLoaded(false);
                setCandidateIdx((i) => i + 1);
                return;
              }
              if (nw === 0 || nh === 0) {
                setImgLoaded(false);
                setCandidateIdx((i) => i + 1);
                return;
              }
              setImgLoaded(true);
            }}
            onError={() => {
              setImgLoaded(false);
              setCandidateIdx((i) => i + 1);
            }}
            className={`absolute inset-0 w-full h-full ${imgPaddingClass} object-contain transition-opacity duration-150 ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </span>
    );
  }

  return (
    <span
      className={`${dimClass} aspect-square shrink-0 inline-flex items-center justify-center`}
      style={{
        backgroundColor: `${categoryColor}1A`,
        color: categoryColor,
      }}
    >
      <CategoryIcon name={categoryIcon} className={iconClass} />
    </span>
  );
}
