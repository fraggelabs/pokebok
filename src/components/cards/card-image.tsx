/* eslint-disable @next/next/no-img-element -- card images are served as-is from TCGdex in
   the sizes they publish; re-encoding through an image optimizer would cost quality and quota. */
import { CARD_IMAGE_HEIGHT, CARD_IMAGE_WIDTH, cardImageSrcSet, cardImageUrl } from "@/lib/catalog/images";

type Props = {
  baseUrl: string | null;
  alt: string;
  nameJa: string;
  /** Gallery tiles use responsive webp; the detail view uses the full-quality png. */
  variant?: "tile" | "detail";
  sizes?: string;
  priority?: boolean;
  className?: string;
};

export function CardImage({
  baseUrl,
  alt,
  nameJa,
  variant = "tile",
  sizes,
  priority,
  className = "",
}: Props) {
  if (!baseUrl) return <MissingCardImage nameJa={nameJa} className={className} />;

  const common = {
    width: CARD_IMAGE_WIDTH,
    height: CARD_IMAGE_HEIGHT,
    decoding: "async" as const,
    loading: priority ? ("eager" as const) : ("lazy" as const),
    fetchPriority: priority ? ("high" as const) : undefined,
    className: `aspect-card h-auto w-full rounded-card bg-surface-sunken object-contain ${className}`,
  };

  if (variant === "detail") return <img src={cardImageUrl(baseUrl, "high", "png")} alt={alt} {...common} />;
  return (
    <img
      alt={alt}
      src={cardImageUrl(baseUrl, "low")}
      srcSet={cardImageSrcSet(baseUrl)}
      sizes={sizes ?? "(min-width: 1024px) 200px, (min-width: 640px) 30vw, 45vw"}
      {...common}
    />
  );
}

/** Shown instead of an image when no Japanese scan exists. Never replaced by another edition. */
export function MissingCardImage({ nameJa, className = "" }: { nameJa: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={`${nameJa}: Japanese image not yet available`}
      className={`flex aspect-card w-full flex-col items-center justify-center gap-2 rounded-card border border-dashed border-border-strong bg-surface-sunken p-3 text-center ${className}`}
    >
      <span lang="ja" className="text-sm leading-snug text-text-muted">
        {nameJa}
      </span>
      <span className="text-[0.6875rem] tracking-wide text-text-subtle uppercase">
        Image not yet available
      </span>
    </div>
  );
}
