import type { Metadata } from "next";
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
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from "@/components/ui/icons";
import { Panel } from "@/components/ui/panel";
import { formatReleaseDate, printedNumber, setNeighbours } from "@/lib/catalog/display";
import { CARD_IMAGE_HEIGHT, CARD_IMAGE_WIDTH, cardImageUrl } from "@/lib/catalog/images";
import { cardmarketUrl } from "@/lib/prices/cardmarket";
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
  const description = `${name} from ${card.set.nameEn}.`;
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
  const values = cardValues(card);

  return (
    <PageContainer>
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
          className="noise relative overflow-hidden rounded-[2rem] border border-[var(--stage-edge)] text-[var(--stage-text)] shadow-stage"
          style={{
            background:
              "radial-gradient(45% 70% at 22% 45%, var(--stage-glow-2), transparent 70%), radial-gradient(45% 80% at 85% 115%, var(--stage-glow), transparent 72%), var(--stage-base)",
          }}
        >
          <div className="grid gap-8 px-6 py-8 sm:px-10 sm:py-10 md:grid-cols-[minmax(0,22rem)_1fr] md:items-center md:gap-12 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-16">
            <div className="mx-auto w-full max-w-xs sm:max-w-sm md:max-w-none">
              {card.imageBaseUrl ? (
                <CardFinishViewer
                  key={card.id}
                  profile={card.effectProfile}
                  setId={card.set.id}
                  stage={card.stage}
                  rarityCode={card.rarityCode}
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
                className="inline-block rounded-xl transition duration-300 hover:-translate-y-0.5"
              >
                <SetBadge set={card.set} />
              </Link>
              <h1
                id="card-title"
                className="mt-5 font-display text-4xl leading-none font-extrabold tracking-[-0.03em] text-balance sm:text-5xl"
              >
                {name}
              </h1>
              <ul aria-label="Number and rarity" className="mt-5 flex flex-wrap gap-2 text-sm">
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
              {/* The tags wait for their own query; until then, the Pokémon alone. */}
              <Suspense fallback={<InTheArtwork card={card} tags={[]} />}>
                <ArtworkTags card={card} />
              </Suspense>
              <Suspense fallback={null}>
                <Evolutions card={card} />
              </Suspense>
              {values.length > 0 && (
                <div>
                  <CardValue values={values} updatedAt={card.value?.updatedAt ?? null} />
                </div>
              )}
              {card.cardmarketId && (
                <div className="mt-3">
                  <a
                    href={cardmarketUrl(card.cardmarketId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClasses("secondary", "sm")}
                  >
                    See offers on Cardmarket
                    <ExternalLinkIcon className="size-3.5" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </div>
              )}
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

/**
 * A price per finish, named like the finish switch beside the card. Cardmarket's reverse holo price
 * is published for every card, so it only counts for cards that have such a print.
 */
function cardValues(card: CardDetail) {
  const standard = { label: EFFECT_LABELS[card.effectProfile], eur: card.value?.eur ?? null };
  const reverse = { label: EFFECT_LABELS["reverse-holo"], eur: card.value?.reverseEur ?? null };
  return [standard, ...(hasReverseVariant(card.variants) ? [reverse] : [])].filter(
    (value): value is { label: string; eur: number } => value.eur !== null,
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
    <div key={row.label} className="mt-3 flex flex-wrap items-center gap-2 first:mt-5">
      <span className="mr-1 text-sm opacity-70">{row.label}</span>
      <ul aria-label={row.label} className="flex flex-wrap gap-2">
        {row.pokemon.map((p) => (
          <li key={p.slug}>
            <Chip href={`/pokemon/${p.slug}`} strong>
              {p.nameEn}
            </Chip>
          </li>
        ))}
      </ul>
    </div>
  ));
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

async function ArtworkTags({ card }: { card: CardDetail }) {
  return <InTheArtwork card={card} tags={await getCardTags(card.id)} />;
}

/** The Pokémon and artwork tags as link chips on the stage, each leading to more like it. */
function InTheArtwork({ card, tags }: { card: CardDetail; tags: { slug: string; nameEn: string }[] }) {
  if (card.pokemon.length === 0 && tags.length === 0) return null;
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm opacity-70">In the artwork</span>
      {card.pokemon.length > 0 && (
        <ul aria-label="Pokémon" className="flex flex-wrap gap-2">
          {card.pokemon.map((p) => (
            <li key={p.dexId}>
              <Chip href={`/pokemon/${p.slug}`} strong>
                {p.nameEn}
              </Chip>
            </li>
          ))}
        </ul>
      )}
      {tags.length > 0 && (
        <ul aria-label="Artwork tags" className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li key={tag.slug}>
              <Chip href={`/tags/${tag.slug}`}>{tag.nameEn}</Chip>
            </li>
          ))}
        </ul>
      )}
    </div>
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

      {related.samePokemon.length > 0 && card.pokemon[0] && (
        <RelatedPanel
          id="more-pokemon"
          title={`More ${pokemonNames}`}
          href={`/pokemon/${card.pokemon[0].slug}`}
        >
          <FeatureCarousel cards={related.samePokemon} label={`More ${pokemonNames} cards`} bleed="panel" />
        </RelatedPanel>
      )}
      {related.sameIllustrator.length > 0 && card.illustrator && illustratorHref && (
        <RelatedPanel
          id="more-illustrator"
          title={`More by ${card.illustrator.name}`}
          href={illustratorHref}
          tone="var(--stage-glow-2)"
        >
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
  return <div className="h-64 animate-pulse rounded-3xl border border-panel-edge bg-panel shadow-panel" />;
}

function Pill({ children }: { children: ReactNode }) {
  return (
    <li className="rounded-full border border-[var(--stage-edge)] bg-panel/60 px-3 py-1 font-medium">
      {children}
    </li>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-surface-sunken/70 px-4 py-3">
      <dt className="text-xs text-text-subtle">{label}</dt>
      <dd className="mt-1 font-medium break-words">{children}</dd>
    </div>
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
      className={`inline-block rounded-full border border-[var(--stage-edge)] px-3 py-1 text-sm transition hover:border-accent hover:bg-accent/12 hover:text-accent ${
        strong ? "bg-surface-raised/80 font-medium" : "bg-panel/40"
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
  tone,
  children,
}: {
  id: string;
  title: string;
  href: string;
  tone?: string;
  children: ReactNode;
}) {
  return (
    <Panel aria-labelledby={id} tone={tone}>
      <SectionHeader id={id} title={title} href={href} />
      {children}
    </Panel>
  );
}
