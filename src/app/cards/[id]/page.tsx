import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { CardImage, MissingCardImage } from "@/components/cards/card-image";
import { CardFinishViewer } from "@/components/cards/card-finish-viewer";
import { SetBadge } from "@/components/cards/set-tile";
import { CardValue } from "@/components/prices/card-value";
import { hasReverseVariant } from "@/lib/catalog/effects";
import { AdminCardLink } from "@/components/admin/admin-card-link";
import { CollectionButtons } from "@/components/collection/collection-buttons";
import { FeatureCarousel, SectionHeader } from "@/components/discovery/sections";
import { getCardTags } from "@/lib/discovery/queries";
import { PageContainer } from "@/components/layout/page-intro";
import { buttonClasses } from "@/components/ui/button";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Panel } from "@/components/ui/panel";
import { formatReleaseDate, printedNumber } from "@/lib/catalog/display";
import { CARD_IMAGE_HEIGHT, CARD_IMAGE_WIDTH, cardImageUrl } from "@/lib/catalog/images";
import { getCard, getFeaturedCardIds, getRelatedCards, type CardDetail } from "@/lib/catalog/queries";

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
 * A card's page: the card on a stage (like the homepage hero) with its set, name, number and
 * rarity and the buttons to collect it; then its details and what's in the artwork in panels,
 * and more cards of the same Pokémon and by the same illustrator.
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

  return (
    <PageContainer>
      <div className="grid grid-cols-1 gap-6">
        <nav aria-label="Breadcrumb">
          <Link href={setHref} className={buttonClasses("ghost", "sm", "-ml-2")}>
            <ChevronLeftIcon className="size-4" />
            {card.set.nameEn}
          </Link>
        </nav>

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
              {card.value && (
                <div>
                  <CardValue eur={card.value.eur} updatedAt={card.value.updatedAt} />
                </div>
              )}
              <div className="mt-8">
                <CollectionButtons cardId={card.id} />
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
 * Everything below the stage. It waits for more queries (related cards, artwork tags), so it
 * streams in after the stage: on a card's first visit the big image starts loading sooner.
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
  const [related, tags] = await Promise.all([getRelatedCards(card), getCardTags(card.id)]);
  const pokemonNames = card.pokemon.map((p) => p.nameEn).join(" & ");
  const artwork = tags.length > 0 || card.pokemon.length > 0;

  return (
    <>
      <div
        className={`grid grid-cols-1 gap-6 ${artwork ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}
      >
        <Panel aria-labelledby="card-details">
          <h2 id="card-details" className="font-display text-2xl font-extrabold tracking-tight">
            Details
          </h2>
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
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

        {artwork && (
          <Panel aria-labelledby="card-artwork" tone="color-mix(in srgb, #2dd4bf 18%, transparent)">
            <h2 id="card-artwork" className="font-display text-2xl font-extrabold tracking-tight">
              In the artwork
            </h2>
            {card.pokemon.length > 0 && (
              <ul aria-label="Pokémon" className="mt-5 flex flex-wrap gap-2">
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
              <ul
                aria-label="Artwork tags"
                className={`flex flex-wrap gap-2 ${card.pokemon.length > 0 ? "mt-3" : "mt-5"}`}
              >
                {tags.map((tag) => (
                  <li key={tag.slug}>
                    <Chip href={`/tags/${tag.slug}`}>{tag.nameEn}</Chip>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>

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

/** A link chip: Pokémon (strong) and artwork tags. */
function Chip({ href, strong = false, children }: { href: string; strong?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={`inline-block rounded-full border px-3.5 py-1.5 text-sm transition hover:border-accent hover:bg-accent/12 hover:text-accent ${
        strong
          ? "border-border-strong bg-surface-raised font-medium"
          : "border-border bg-panel/60 text-text-muted"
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
