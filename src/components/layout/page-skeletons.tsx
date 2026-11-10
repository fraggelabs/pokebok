import { PageContainer } from "./page-intro";

const bar = "animate-pulse rounded bg-surface-sunken";

/** Shown while a card page that was not prerendered loads. */
export function CardPageSkeleton() {
  return (
    <PageContainer>
      <div className={`h-6 w-32 ${bar}`} />
      <div className="mt-6 grid gap-8 rounded-corner border border-[var(--stage-edge)] bg-[var(--stage-base)] px-6 py-8 sm:px-10 sm:py-10 md:grid-cols-[minmax(0,22rem)_1fr] md:items-center md:gap-12 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-16">
        <div className="mx-auto aspect-card w-full max-w-xs animate-pulse rounded-card bg-surface-sunken sm:max-w-sm md:max-w-none" />
        <div className="space-y-5">
          <div className={`h-14 w-32 ${bar}`} />
          <div className={`h-12 w-2/3 ${bar}`} />
          <div className={`h-7 w-1/2 ${bar}`} />
          <div className={`mt-8 h-10 w-56 ${bar}`} />
        </div>
      </div>
    </PageContainer>
  );
}

/** Shown while a gallery page (set, illustrator, Pokémon, theme, tag, new cards) that was not prerendered loads. */
export function GalleryPageSkeleton() {
  return (
    <PageContainer>
      <div className={`h-4 w-32 ${bar}`} />
      <div className={`mt-4 h-11 w-1/2 ${bar}`} />
      <div className={`mt-3 h-5 w-1/4 ${bar}`} />
      <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="aspect-card animate-pulse rounded-card bg-surface-sunken" />
        ))}
      </div>
    </PageContainer>
  );
}
