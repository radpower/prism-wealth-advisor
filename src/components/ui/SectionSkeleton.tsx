export function SectionSkeleton() {
  return (
    <div className="space-y-5 animate-fade-in" aria-busy="true" aria-label="A carregar secção">
      {/* Título skeleton */}
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-xl skeleton-shimmer" />
          <div className="h-4 w-72 max-w-full rounded-lg skeleton-shimmer" />
        </div>
        <div className="h-9 w-28 rounded-xl skeleton-shimmer hidden sm:block" />
      </div>

      {/* Cartão Bento skeleton */}
      <div className="apple-card rounded-[26px] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-5 w-44 rounded-lg skeleton-shimmer" />
          <div className="h-7 w-24 rounded-full skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="h-24 rounded-2xl skeleton-shimmer" />
          <div className="h-24 rounded-2xl skeleton-shimmer" />
          <div className="h-24 rounded-2xl skeleton-shimmer" />
        </div>
      </div>

      {/* Lista skeleton */}
      <div className="apple-card rounded-[26px] p-5 space-y-3">
        <div className="h-5 w-36 rounded-lg skeleton-shimmer" />
        <div className="h-14 rounded-2xl skeleton-shimmer" />
        <div className="h-14 rounded-2xl skeleton-shimmer" />
        <div className="h-14 rounded-2xl skeleton-shimmer" />
      </div>
    </div>
  );
}
