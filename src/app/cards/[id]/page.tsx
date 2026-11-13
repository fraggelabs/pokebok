import type { Metadata } from "next";
import { Fact } from "@/components/ui/fact";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { CardImage, MissingCardImage } from "@/components/cards/card-image";
import { CardFinishViewer } from "@/components/cards/card-finish-viewer";
import { SetBadge } from "@/components/cards/set-tile";
import { CardValue } from "@/components/prices/card-value";
import { EFFECT_LABELS, hasReverseVariant } from "@/lib/catalog/effects";
import { evolutionDirections } from "@/lib/catalog/evolutions";
import { AdminCardLink } from "@/components/admin/admin-card-link";
import { CollectionButtons } from "@/components/collection/collection-buttons";
import { FeatureCarousel, SectionHeader } from "@/components/discovery/sections";
import { getCardTags } from "@/lib/discovery/queries";
import { PageContainer } from "@/components/layout/page-intro";
import { buttonClasses, iconButton } from "@/components/ui/button";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { Panel } from "@/components/ui/panel";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd, cardDescription, cardJsonLd } from "@/lib/seo";
import { siteUrl } from "@/lib/supabase/env";
import { formatReleaseDate, printedNumber, setNeighbours } from "@/lib/catalog/display";
import { CARD_IMAGE_HEIGHT, CARD_IMAGE_WIDTH, cardImageUrl } from "@/lib/catalog/images";
import {
  getCard,
  getEvolutions,
  getFeaturedCardIds,
  getRelatedCards,
  getSet,
  type CardDetail,
} from "@/lib/catalog/queries";

export async function generateStaticParams() {
  return (await getFeaturedCardIds()).map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/cards/[id]">): Promise<Metadata> {
  const card = await getCard(decodeURIComponent((await params).id));
  if (!card) return {};
  const name = card.nameEn;
  const description = cardDescription(card);
  return {
    title: `${name} · ${card.set.nameEn}`,
    description,
    alternates: { canonical: `/cards/${encodeURIComponent(card.id)}` },
    // Cards without an image have nothing to share.
    openGraph: card.imageBaseUrl
      ? {
          title: name,
          description,
          images: [
            {
              url: cardImageUrl(card.imageBaseUrl, "high", "png"),
              width: CARD_IMAGE_WIDTH,
              height: CARD_IMAGE_HEIGHT,
            },
          ],
        }
      : undefined,
  };
}

/**
 * A card's page: the card on a stage (like the homepage hero) with its set, name, number, rarity,
 * what's in the artwork and the buttons to collect it; then its details in a panel, and more
 * cards of the same Pokémon and by the same illustrator.
 */
export default async function CardPage({ params }: PageProps<"/cards/[id]">) {
  const card = await getCard(decodeURIComponent((await params).id));
  if (!card) notFound();
  const name = card.nameEn;
  const number = printedNumber(card.localId, card.set.officialCount);
  const released = formatReleaseDate(card.set.releaseDate);
  const setHref = `/sets/${encodeURIComponent(card.set.id)}`;
  const illustratorHref = card.illustrator
    ? `/illustrators/${encodeURIComponent(card.illustrator.slug)}`
    : null;

  const base = siteUrl();
  return (
    <PageContainer>
      <JsonLd data={cardJsonLd(base, card)} />
      <JsonLd
        data={breadcrumbJsonLd(base, [
          { name: "Sets", path: "/sets" },
          { name: card.set.nameEn, path: setHref },
          { name, path: `/cards/${encodeURIComponent(card.id)}` },
        ])}
      />
      <div className="grid grid-cols-1 gap-6">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="-ml-2 min-w-0">
            <Link href={setHref} className={buttonClasses("ghost", "sm", "max-w-full")}>
              <ChevronLeftIcon className="size-4 shrink-0" />
              <span className="truncate">{card.set.nameEn}</span>
            </Link>
          </nav>
          {/* The arrows wait for the set's card list; the big image shouldn't. */}
          <Suspense fallback={null}>
            <SetStepper card={card} />
          </Suspense>
        </div>

        <section
          aria-labelledby="card-title"
          className="noise relative overflow-hidden rounded-corner border border-[var(--stage-edge)] bg-[var(--stage-base)] text-[var(--stage-text)] shadow-stage"
        >
          <div className="grid gap-8 px-6 py-8 sm:px-10 sm:py-10 md:grid-cols-[minmax(0,22rem)_1fr] md:items-center md:gap-12 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-16">
            {/* The card page's only glow: lavender behind the card, wherever the layout puts it. */}
            <div className="glow-behind mx-auto w-full max-w-xs [--glow-hold:42%] [--glow-reach:-4rem_-11rem_-2.5rem_-8rem] [--glow:var(--card-glow)] sm:max-w-sm md:max-w-none">
              {card.imageBaseUrl ? (
                <CardFinishViewer
                  key={card.id}
                  profile={card.effectProfile}
                  setId={card.set.id}
                  stage={card.stage}
                  rarityCode={card.rarityCode}
                  category={card.category}
                  cardId={card.id}
                  reverseAvailable={hasReverseVariant(card.variants)}
                >
                  <div className="rounded-card shadow-card-hover">
                    <CardImage
                      baseUrl={card.imageBaseUrl}
                      alt={`${name}, ${card.set.nameEn} ${number}`}
                      name={name}
                      variant="detail"
                      priority
                    />
                  </div>
                </CardFinishViewer>
              ) : (
                <MissingCardImage name={name} />
              )}
            </div>

            <div className="min-w-0">
              <Link
                href={setHref}
                className="inline-block rounded-corner transition duration-300 hover:-translate-y-0.5"
              >
                <SetBadge set={card.set} />
              </Link>
              <h1
                id="card-title"
                className="mt-5 font-display text-4xl leading-none font-extrabold tracking-[-0.03em] text-balance sm:text-5xl"
              >
                {name}
              </h1>
              <ul aria-label="Number and rarity" className="mt-5 flex flex-wrap gap-2 text-[0.9rem]">
                <Pill>
                  <span className="font-mono">{number}</span>
                </Pill>
                {card.rarity && <Pill>{card.rarity.nameEn}</Pill>}
              </ul>
              {card.illustrator && illustratorHref && (
                <p className="mt-5 opacity-80">
                  Illustrated by{" "}
                  <Link href={illustratorHref} className="font-medium link">
                    {card.illustrator.name}
                  </Link>
                </p>
              )}
              {/* One row per kind of link. Evolutions and tags wait for their own queries. */}
              <div className="mt-5 space-y-3">
                {card.pokemon.length > 0 && (
                  <ChipRow label="Pokémon">
                    {card.pokemon.map((p) => (
                      <li key={p.dexId}>
                        <Chip href={`/pokemon/${p.slug}`} strong>
                          {p.nameEn}
                        </Chip>
                      </li>
                    ))}
                  </ChipRow>
                )}
                <Suspense fallback={null}>
                  <Evolutions card={card} />
                </Suspense>
                <Suspense fallback={null}>
                  <ArtworkTags cardId={card.id} />
                </Suspense>
              </div>
              <CardValue
                key={card.id}
                cardId={card.id}
                standardLabel={EFFECT_LABELS[card.effectProfile]}
                reverseLabel={hasReverseVariant(card.variants) ? EFFECT_LABELS["reverse-holo"] : null}
              />
              <div className="mt-8">
                <CollectionButtons key={card.id} cardId={card.id} />
              </div>
              <AdminCardLink cardId={card.id} />
            </div>
          </div>
        </section>

        <Suspense fallback={<CardMoreSkeleton />}>
          <CardMore
            card={card}
            number={number}
            released={released}
            setHref={setHref}
            illustratorHref={illustratorHref}
          />
        </Suspense>
      </div>
    </PageContainer>
  );
}

/** The stages before and after this card, each leading to that Pokémon's cards. */
async function Evolutions({ card }: { card: CardDetail }) {
  if (card.pokemon.length !== 1) return null;
  const directions = evolutionDirections(card);
  if (!directions.from && !directions.into) return null;
  const { dexId, evolvesFromDex } = card.pokemon[0];
  const { from, into } = await getEvolutions(dexId, evolvesFromDex);
  const rows = [
    { label: "Evolves from", pokemon: directions.from && from ? [from] : [] },
    { label: "Evolves into", pokemon: directions.into ? into : [] },
  ].filter((row) => row.pokemon.length > 0);
  return rows.map((row) => (
    <ChipRow key={row.label} label={row.label}>
      {row.pokemon.map((p) => (
        <li key={p.slug}>
          <Chip href={`/pokemon/${p.slug}`} strong>
            {p.nameEn}
          </Chip>
        </li>
      ))}
    </ChipRow>
  ));
}

/** A kind of link on the stage: its label above the chips on a phone, beside them on a larger screen. */
function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-[7rem_1fr] sm:gap-3">
      <span className="text-sm font-medium text-text-muted sm:pt-1.5">{label}</span>
      <ul aria-label={label} className="flex flex-wrap gap-2">
        {children}
      </ul>
    </div>
  );
}

/**
 * Previous and next card in the set's order, for going through a set card by card. At either end
 * of the set the arrow stays in place, greyed out, so the other one doesn't move under the pointer.
 */
async function SetStepper({ card }: { card: CardDetail }) {
  const set = await getSet(card.set.id);
  if (!set) return null;
  const { position, total, previous, next } = setNeighbours(set.cards, card.id);
  if (!position || total < 2) return null;
  return (
    <nav aria-label="Cards in this set" className="flex shrink-0 items-center gap-1">
      <StepLink direction="Previous" card={previous} />
      <span className="px-1 font-mono text-xs text-text-muted tabular-nums">
        {position} / {total}
      </span>
      <StepLink direction="Next" card={next} />
    </nav>
  );
}

function StepLink({
  direction,
  card,
}: {
  direction: "Previous" | "Next";
  card: { id: string; nameEn: string } | null;
}) {
  const Icon = direction === "Previous" ? ChevronLeftIcon : ChevronRightIcon;
  const classes = `${iconButton} max-sm:size-11`;
  if (!card) {
    return (
      <span aria-hidden className={`${classes} pointer-events-none opacity-30`}>
        <Icon className="size-5" />
      </span>
    );
  }
  return (
    // No prefetch: it would make Vercel render and store each neighbour (ISR writes, see CardTile).
    <Link
      href={`/cards/${encodeURIComponent(card.id)}`}
      prefetch={false}
      aria-label={`${direction} card: ${card.nameEn}`}
      className={classes}
    >
      <Icon className="size-5" />
    </Link>
  );
}

/** What the artwork shows, as link chips leading to more like it. */
async function ArtworkTags({ cardId }: { cardId: string }) {
  const tags = await getCardTags(cardId);
  if (tags.length === 0) return null;
  return (
    <ChipRow label="In the artwork">
      {tags.map((tag) => (
        <li key={tag.slug}>
          <Chip href={`/tags/${tag.slug}`}>{tag.nameEn}</Chip>
        </li>
      ))}
    </ChipRow>
  );
}

/**
 * Everything below the stage. It waits for more queries (related cards), so it streams in after
 * the stage: on a card's first visit the big image starts loading sooner.
 */
async function CardMore({
  card,
  number,
  released,
  setHref,
  illustratorHref,
}: {
  card: CardDetail;
  number: string;
  released: string | null;
  setHref: string;
  illustratorHref: string | null;
}) {
  const related = await getRelatedCards(card);
  const pokemonNames = card.pokemon.map((p) => p.nameEn).join(" & ");

  return (
    <>
      <Panel aria-labelledby="card-details">
        <h2 id="card-details" className="font-display text-2xl font-extrabold tracking-tight">
          Details
        </h2>
        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Fact label="Set">
            <Link href={setHref} className="link">
              {card.set.nameEn}
            </Link>
          </Fact>
          <Fact label="Number">
            <span className="font-mono">{number}</span>
          </Fact>
          <Fact label="Released">{released ?? <Unknown />}</Fact>
          <Fact label="Rarity">{card.rarity?.nameEn ?? <Unknown />}</Fact>
          <Fact label="Series">{card.series.nameEn}</Fact>
          <Fact label="Illustrator">
            {card.illustrator && illustratorHref ? (
              <Link href={illustratorHref} className="link">
                {card.illustrator.name}
              </Link>
            ) : (
              <Unknown />
            )}
          </Fact>
        </dl>
      </Panel>

      {related.samePokemon.length > 0 && card.pokemon.length === 1 && (
        <RelatedPanel
          id="more-pokemon"
          title={`More ${pokemonNames}`}
          href={`/pokemon/${card.pokemon[0].slug}`}
        >
          <FeatureCarousel cards={related.samePokemon} label={`More ${pokemonNames} cards`} bleed="panel" />
        </RelatedPanel>
      )}
      {/* The row holds cards of each of a card's Pokémon (Tag Teams and the like): a page each. */}
      {related.samePokemon.length > 0 && card.pokemon.length > 1 && (
        <Panel aria-labelledby="more-pokemon">
          <SectionHeader id="more-pokemon" title={`More ${pokemonNames}`}>
            <ul aria-label="All cards of each" className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium">
              {card.pokemon.map((p) => (
                <li key={p.dexId}>
                  <Link href={`/pokemon/${p.slug}`} className="link">
                    All {p.nameEn}
                  </Link>
                </li>
              ))}
            </ul>
          </SectionHeader>
          <FeatureCarousel cards={related.samePokemon} label={`More ${pokemonNames} cards`} bleed="panel" />
        </Panel>
      )}
      {related.sameIllustrator.length > 0 && card.illustrator && illustratorHref && (
        <RelatedPanel id="more-illustrator" title={`More by ${card.illustrator.name}`} href={illustratorHref}>
          <FeatureCarousel
            cards={related.sameIllustrator}
            label={`More cards by ${card.illustrator.name}`}
            bleed="panel"
          />
        </RelatedPanel>
      )}
    </>
  );
}

/** Holds the space of the details panel while CardMore loads. */
function CardMoreSkeleton() {
  return <div className="h-64 animate-pulse rounded-corner border border-panel-edge bg-panel shadow-panel" />;
}

function Pill({ children }: { children: ReactNode }) {
  return (
    <li className="rounded-corner border border-[var(--stage-edge)] bg-panel/60 px-3 py-1 font-control font-semibold">
      {children}
    </li>
  );
}

function Unknown() {
  return <span className="font-normal text-text-subtle">Unknown</span>;
}

/** A link chip on the stage: Pokémon (strong) and artwork tags. */
function Chip({ href, strong = false, children }: { href: string; strong?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={`inline-block rounded-corner border border-[var(--stage-edge)] px-3 py-1 font-control text-[0.9rem] font-semibold transition hover:border-accent hover:bg-hover-bg hover:text-hover-text ${
        strong ? "bg-surface-raised/80" : "bg-panel/40"
      }`}
    >
      {children}
    </Link>
  );
}

function RelatedPanel({
  id,
  title,
  href,
  children,
}: {
  id: string;
  title: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <Panel aria-labelledby={id}>
      <SectionHeader id={id} title={title} href={href} />
      {children}
    </Panel>
  );
}
