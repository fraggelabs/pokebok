import { cardCount } from "@/lib/catalog/display";
import Link from "next/link";
import type { ReactNode } from "react";
import { CardTile } from "@/components/cards/card-tile";
import { ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ROW_BLEED, ScrollRow, type RowBleed } from "@/components/ui/scroll-row";
import type { CardSummary } from "@/lib/catalog/queries";
import type { FeaturedIllustrator, ThemeWithCards } from "@/lib/discovery/queries";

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
  children,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  href?: string;
  linkLabel?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-1 text-sm font-medium text-accent">{eyebrow}</p>}
        <h2 id={id} className="font-display text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">
          {title}
        </h2>
        {children && <div className="mt-2 text-pretty text-text-muted">{children}</div>}
      </div>
      {href && (
        <Link
          href={href}
          className="shrink-0 rounded-full px-3 py-1.5 text-sm font-medium text-text-muted transition hover:bg-surface-sunken hover:text-text active:scale-95"
        >
          {linkLabel}
        </Link>
      )}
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

export function WeeklyThemeSection({ theme }: { theme: ThemeWithCards }) {
  return (
    <Panel aria-labelledby="weekly-theme" tone="var(--stage-glow-2)">
      <SectionHeader id="weekly-theme" eyebrow="This week's theme" title={theme.title}>
        {theme.description}
      </SectionHeader>
      <FeatureCarousel cards={theme.cards.slice(0, 20)} label={`${theme.title} cards`} bleed="panel" />
      <ButtonLink href={`/themes/${theme.slug}`} variant="secondary" className="mt-2">
        Explore the theme
      </ButtonLink>
    </Panel>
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
    <Panel aria-labelledby="featured-illustrator" tone="var(--stage-glow)">
      <SectionHeader id="featured-illustrator" eyebrow="Featured illustrator" title={illustrator.name}>
        <p className="line-clamp-4 max-w-xl leading-relaxed">
          {illustrator.bio ??
            `${illustrator.name} has illustrated ${illustrator.cardCount} cards in our catalog${span ? `, ${span}` : ""}.`}
        </p>
      </SectionHeader>
      <FeatureCarousel cards={illustrator.cards} label={`Cards by ${illustrator.name}`} bleed="panel" />
      <ButtonLink
        href={`/illustrators/${encodeURIComponent(illustrator.slug)}`}
        variant="secondary"
        className="mt-2"
      >
        See all {cardCount(illustrator.cardCount)}
      </ButtonLink>
    </Panel>
  );
}
