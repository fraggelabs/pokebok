import { cardCount } from "@/lib/catalog/display";
import Link from "next/link";
import type { ReactNode } from "react";
import { CardTile } from "@/components/cards/card-tile";
import { ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ROW_BLEED, ScrollRow, type RowBleed } from "@/components/ui/scroll-row";
import type { CardSummary } from "@/lib/catalog/queries";
import type { FeaturedIllustrator, ThemeWithCards } from "@/lib/discovery/queries";
import { themeBackground } from "@/lib/discovery/theme-art";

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
        <Link href={href} className="shrink-0 text-sm font-medium link">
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

/**
 * The shared layout of the weekly theme and the featured illustrator, which sit side by side:
 * the same text block height (three lines, clamped), the same card row and the button at the
 * bottom, so the two panels line up whatever their texts.
 */
function FeaturePanel({
  id,
  eyebrow,
  title,
  text,
  tone,
  cards,
  cardsLabel,
  href,
  action,
  background,
}: {
  id: string;
  eyebrow: string;
  title: string;
  text: string;
  tone: string;
  cards: CardSummary[];
  cardsLabel: string;
  href: string;
  action: string;
  /** Art behind the panel (a theme's background), faded so the text stays readable. */
  background?: string | null;
}) {
  return (
    <Panel aria-labelledby={id} tone={tone} className="relative flex h-full flex-col overflow-hidden">
      {background && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- our own static image */}
          <img
            src={background}
            alt=""
            decoding="async"
            className="absolute inset-0 -z-10 h-full w-full object-cover"
          />
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-gradient-to-b from-panel/95 via-panel/55 to-panel/85"
          />
        </>
      )}
      <p className="mb-1 text-sm font-medium text-accent">{eyebrow}</p>
      <h2 id={id} className="truncate font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
        {title}
      </h2>
      <p className="mt-2 line-clamp-3 min-h-[3lh] max-w-2xl leading-relaxed text-pretty text-text-muted">
        {text}
      </p>
      <div className="mt-6">
        <FeatureCarousel cards={cards} label={cardsLabel} bleed="panel" />
      </div>
      <div className="mt-auto pt-2">
        <ButtonLink href={href} variant="secondary">
          {action}
        </ButtonLink>
      </div>
    </Panel>
  );
}

export function WeeklyThemeSection({ theme }: { theme: ThemeWithCards }) {
  return (
    <FeaturePanel
      id="weekly-theme"
      eyebrow="This week's theme"
      title={theme.title}
      text={theme.description ?? `${cardCount(theme.cardCount)} with this artwork.`}
      tone="var(--stage-glow-2)"
      cards={theme.cards.slice(0, 20)}
      cardsLabel={`${theme.title} cards`}
      href={`/themes/${theme.slug}`}
      action="Explore the theme"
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
    <FeaturePanel
      id="featured-illustrator"
      eyebrow="Featured illustrator"
      title={illustrator.name}
      text={
        illustrator.bio ??
        `${illustrator.name} has illustrated ${illustrator.cardCount} cards in our catalog${span ? `, ${span}` : ""}.`
      }
      tone="var(--stage-glow)"
      cards={illustrator.cards}
      cardsLabel={`Cards by ${illustrator.name}`}
      href={`/illustrators/${encodeURIComponent(illustrator.slug)}`}
      action={`See all ${cardCount(illustrator.cardCount)}`}
    />
  );
}
