import { cardCount } from "@/lib/catalog/display";
import Link from "next/link";
import type { ReactNode } from "react";
import { CardTile } from "@/components/cards/card-tile";
import { ROW_BLEED, ScrollRow, type RowBleed } from "@/components/ui/scroll-row";
import type { CardSummary } from "@/lib/catalog/queries";
import type { FeaturedIllustrator, ThemeWithCards } from "@/lib/discovery/queries";
import { themeBackground } from "@/lib/discovery/theme-art";
import { FeatureBanner } from "./feature-banner";

/**
 * A section's heading row: an optional short label (only where it says something the title
 * doesn't, e.g. "This week's theme"), the title and an optional link to everything.
 */
export function SectionHeader({
  id,
  eyebrow,
  title,
  href,
  linkLabel = "View all",
  action,
  children,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  href?: string;
  linkLabel?: string;
  /** Something to press in place of the link (e.g. "Show all"). */
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-1 text-sm font-medium text-accent">{eyebrow}</p>}
        <h2 id={id} className="font-display text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">
          {/* With a page behind it, the title opens it too, like the featured sections' titles. */}
          {href ? (
            <Link href={href} className="transition-colors hover:text-accent">
              {title}
            </Link>
          ) : (
            title
          )}
        </h2>
        {children && <div className="mt-2 text-pretty text-text-muted">{children}</div>}
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-sm font-medium link">
          {linkLabel}
        </Link>
      )}
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** A horizontally scrolling, snap-aligned row of larger cards for featured content. */
export function FeatureCarousel({
  cards,
  label,
  bleed = "page",
}: {
  cards: CardSummary[];
  label: string;
  bleed?: RowBleed;
}) {
  return (
    <ScrollRow
      label={label}
      className={`-mt-3 snap-x snap-mandatory gap-5 pt-4 pb-6 sm:gap-7 ${ROW_BLEED[bleed]}`}
    >
      {cards.map((card, i) => (
        <li key={card.id} className="w-40 shrink-0 snap-start sm:w-48">
          <CardTile card={card} sizes="192px" priority={i < 4} />
        </li>
      ))}
    </ScrollRow>
  );
}

/** This week's theme as a wide banner over the theme's art, with three of its showiest cards. */
export function WeeklyThemeSection({ theme, cards }: { theme: ThemeWithCards; cards: CardSummary[] }) {
  return (
    <FeatureBanner
      id="weekly-theme"
      eyebrow="This week's theme"
      title={theme.title}
      href={`/themes/${theme.slug}`}
      text={theme.description}
      meta={cardCount(theme.cardCount)}
      action="Explore the theme"
      cards={cards}
      cardsLabel={`${theme.title} cards`}
      background={themeBackground(theme.slug)}
    />
  );
}

export function FeaturedIllustratorSection({ illustrator }: { illustrator: FeaturedIllustrator }) {
  const span =
    illustrator.firstYear && illustrator.lastYear && illustrator.firstYear !== illustrator.lastYear
      ? `from ${illustrator.firstYear} to ${illustrator.lastYear}`
      : illustrator.firstYear
        ? `in ${illustrator.firstYear}`
        : null;
  return (
    <FeatureBanner
      id="featured-illustrator"
      eyebrow="Featured illustrator"
      title={illustrator.name}
      href={`/illustrators/${encodeURIComponent(illustrator.slug)}`}
      text={
        illustrator.bio ??
        `${illustrator.name} has illustrated ${illustrator.cardCount} cards in our catalog${span ? `, ${span}` : ""}.`
      }
      action={`See all ${cardCount(illustrator.cardCount)}`}
      cards={illustrator.cards}
      cardsLabel={`Cards by ${illustrator.name}`}
      background="/brand/featured-illustrator.webp"
    />
  );
}
