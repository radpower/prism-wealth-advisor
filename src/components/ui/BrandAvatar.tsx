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

  useEffect(() => {
    setCandidateIdx(0);
  }, [brand?.id]);

  const dimClass = size === 'sm' ? 'w-7 h-7 rounded-lg' : 'w-10 h-10 rounded-[13px]';
  const imgClass = size === 'sm' ? 'w-4.5 h-4.5' : 'w-6 h-6';
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4.5 h-4.5';

  if (brand) {
    const activeUrl = candidates[candidateIdx];
    if (activeUrl) {
      const badgeBg = brand.darkBadgeBg ? '#141416' : '#FFFFFF';
      return (
        <span
          title={brand.label}
          className={`${dimClass} shrink-0 flex items-center justify-center overflow-hidden border border-black/[0.08] dark:border-white/15 shadow-xs`}
          style={{ backgroundColor: badgeBg }}
        >
          <img
            src={activeUrl}
            alt={brand.label}
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={(e) => {
              // O serviço de favicons da Google devolve um globo genérico de 16x16 quando não encontra ícone:
              // rejeita imagens <= 16px para cair no badge limpo da marca!
              if (
                activeUrl.includes('google.com/s2/favicons') &&
                e.currentTarget.naturalWidth <= 16 &&
                e.currentTarget.naturalHeight <= 16
              ) {
                setCandidateIdx((i) => i + 1);
              }
            }}
            onError={() => setCandidateIdx((i) => i + 1)}
            className={`${imgClass} object-contain`}
          />
        </span>
      );
    }

    // Fallback elegante se estiver 100% offline e sem cache
    return (
      <span
        title={brand.label}
        className={`${dimClass} shrink-0 flex items-center justify-center font-bold text-white shadow-xs ${
          size === 'sm' ? 'text-[10px]' : 'text-[12px]'
        }`}
        style={{ backgroundColor: brand.color }}
      >
        {brand.monogram}
      </span>
    );
  }

  return (
    <span
      className={`${dimClass} shrink-0 flex items-center justify-center`}
      style={{
        backgroundColor: `${categoryColor}1A`,
        color: categoryColor,
      }}
    >
      <CategoryIcon name={categoryIcon} className={iconClass} />
    </span>
  );
}
