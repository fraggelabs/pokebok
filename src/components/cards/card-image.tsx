/* eslint-disable @next/next/no-img-element -- card images are served as-is from TCGdex in
   the sizes they publish; re-encoding through an image optimizer would cost quality and quota. */
import {
  CARD_IMAGE_HEIGHT,
  CARD_IMAGE_WIDTH,
  cardImageSrcSet,
  cardImageUrl,
  viaOurDomain,
} from "@/lib/catalog/images";

type Props = {
  baseUrl: string | null;
  alt: string;
  /** Card name, shown on the placeholder when there is no image. */
  name: string;
  /**
   * Gallery tiles use responsive webp; the detail view the full-size webp (3-5x smaller than the
   * png and indistinguishable at display size, which matters on TCGdex's single image server).
   */
  variant?: "tile" | "detail";
  sizes?: string;
  priority?: boolean;
  className?: string;
};

export function CardImage({ baseUrl, alt, name, variant = "tile", sizes, priority, className = "" }: Props) {
  if (!baseUrl) return <MissingCardImage name={name} className={className} />;
  const base = viaOurDomain(baseUrl);

  const common = {
    width: CARD_IMAGE_WIDTH,
    height: CARD_IMAGE_HEIGHT,
    decoding: "async" as const,
    loading: priority ? ("eager" as const) : ("lazy" as const),
    fetchPriority: priority ? ("high" as const) : undefined,
    // text-transparent: while a failed image is retried (src/lib/catalog/image-retry.ts) the box
    // stays empty instead of printing the alt text; screen readers still read it.
    className: `aspect-card h-auto w-full rounded-card bg-surface-sunken object-contain text-transparent ${className}`,
  };

  if (variant === "detail") return <img src={cardImageUrl(base, "high")} alt={alt} {...common} />;
  return (
    <img
      alt={alt}
      src={cardImageUrl(base, "low")}
      srcSet={cardImageSrcSet(base)}
      sizes={sizes ?? "(min-width: 1024px) 200px, (min-width: 640px) 30vw, 45vw"}
      {...common}
    />
  );
}

/** Shown instead of an image when TCGdex has none for the card. */
export function MissingCardImage({ name, className = "" }: { name: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={`${name}: image not yet available`}
      className={`flex aspect-card w-full flex-col items-center justify-center gap-2 rounded-card border border-dashed border-border-strong bg-surface-sunken p-3 text-center ${className}`}
    >
      <span className="text-sm leading-snug text-text-muted">{name}</span>
      <span className="text-[0.6875rem] tracking-wide text-text-subtle uppercase">
        Image not yet available
      </span>
    </div>
  );
}
