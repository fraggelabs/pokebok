import { cardCount } from "@/lib/catalog/display";
import Link from "next/link";
import type { ReactNode } from "react";
import { CardTile } from "@/components/cards/card-tile";
import type { CardSummary } from "@/lib/catalog/queries";
import type { FeaturedIllustrator, ThemeWithCards } from "@/lib/discovery/queries";

export function SectionHeader({
  id,
  eyebrow,
  title,
  href,
  linkLabel = "View all",
  children,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  href?: string;
  linkLabel?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <div className="max-w-2xl">
        <p className="text-xs tracking-[0.2em] text-text-subtle uppercase">{eyebrow}</p>
        <h2 id={id} className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h2>
        {children && <div className="mt-2 text-text-muted">{children}</div>}
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-sm text-text-muted hover:text-text">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

/** A horizontally scrolling, snap-aligned row of larger cards for featured content. */
export function FeatureCarousel({ cards, label }: { cards: CardSummary[]; label: string }) {
  return (
    <ul
      aria-label={label}
      className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto px-4 pt-1 pb-6 sm:-mx-6 sm:scroll-px-6 sm:gap-7 sm:px-6 lg:-mx-8 lg:scroll-px-8 lg:px-8 [&::-webkit-scrollbar]:hidden"
    >
      {cards.map((card, i) => (
        <li key={card.id} className="w-44 shrink-0 snap-start sm:w-56">
          <CardTile card={card} sizes="224px" priority={i < 4} />
        </li>
      ))}
    </ul>
  );
}

export function WeeklyThemeSection({ theme }: { theme: ThemeWithCards }) {
  return (
    <section aria-labelledby="weekly-theme">
      <SectionHeader
        id="weekly-theme"
        eyebrow="This week's theme"
        title={theme.title}
        href={`/themes/${theme.slug}`}
      >
        {theme.description}
      </SectionHeader>
      <FeatureCarousel cards={theme.cards.slice(0, 16)} label={`${theme.title} cards`} />
    </section>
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
    <section aria-labelledby="featured-illustrator" className="grid gap-8 lg:grid-cols-[18rem_1fr] lg:gap-12">
      <div>
        <p className="text-xs tracking-[0.2em] text-text-subtle uppercase">Featured illustrator</p>
        <h2 id="featured-illustrator" className="mt-2 text-3xl font-semibold tracking-tight">
          {illustrator.name}
        </h2>
        <p className="mt-4 leading-relaxed text-text-muted">
          {illustrator.bio ??
            `${illustrator.name} has illustrated ${illustrator.cardCount} Japanese cards with images in our catalog${span ? `, ${span}` : ""}.`}
        </p>
        <Link
          href={`/illustrators/${encodeURIComponent(illustrator.slug)}`}
          className="mt-6 inline-block rounded-full border border-border-strong px-5 py-2 text-sm font-medium hover:bg-surface-sunken"
        >
          See all {cardCount(illustrator.cardCount)}
        </Link>
      </div>
      <FeatureCarousel cards={illustrator.cards} label={`Cards by ${illustrator.name}`} />
    </section>
  );
}
