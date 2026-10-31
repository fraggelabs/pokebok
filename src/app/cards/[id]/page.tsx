import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardImage, MissingCardImage } from "@/components/cards/card-image";
import { CardFinishViewer } from "@/components/cards/card-finish-viewer";
import { CardRow } from "@/components/cards/card-tile";
import { hasReverseVariant } from "@/lib/catalog/effects";
import { AdminCardLink } from "@/components/admin/admin-card-link";
import { CollectionButtons } from "@/components/collection/collection-buttons";
import { getCardTags } from "@/lib/discovery/queries";
import { PageContainer } from "@/components/layout/page-intro";
import { cardDisplayName, cardNumber, formatReleaseDate, isUntranslated } from "@/lib/catalog/display";
import { CARD_IMAGE_HEIGHT, CARD_IMAGE_WIDTH, cardImageUrl } from "@/lib/catalog/images";
import { getCard, getFeaturedCardIds, getRelatedCards } from "@/lib/catalog/queries";

export async function generateStaticParams() {
  return (await getFeaturedCardIds()).map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/cards/[id]">): Promise<Metadata> {
  const card = await getCard(decodeURIComponent((await params).id));
  if (!card) return {};
  const name = cardDisplayName(card);
  const description = `${name} (${card.nameJa}) from ${card.set.nameEn}.`;
  return {
    title: `${name} · ${card.set.nameEn}`,
    description,
    alternates: { canonical: `/cards/${encodeURIComponent(card.id)}` },
    // Sets without Japanese scans have nothing to share; never fall back to another edition's image.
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

const NAME_NOTES: Record<string, string> = {
  community: "Community translation of the English name",
  translation: "English name is our own translation",
  untranslated: "English name not available yet",
};

export default async function CardPage({ params }: PageProps<"/cards/[id]">) {
  const card = await getCard(decodeURIComponent((await params).id));
  if (!card) notFound();
  const [related, tags] = await Promise.all([getRelatedCards(card), getCardTags(card.id)]);
  const name = cardDisplayName(card);
  const released = formatReleaseDate(card.set.releaseDate);

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-sm text-text-subtle">
        <Link href="/sets" className="hover:text-text">
          Sets
        </Link>{" "}
        /{" "}
        <Link href={`/sets/${encodeURIComponent(card.set.id)}`} className="hover:text-text">
          {card.set.nameEn}
        </Link>
      </nav>

      <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,26rem)_1fr] md:gap-16">
        <div className="mx-auto w-full max-w-sm md:max-w-none">
          {card.imageBaseUrl ? (
            <CardFinishViewer
              key={card.id}
              profile={card.effectProfile}
              reverseAvailable={hasReverseVariant(card.variants)}
            >
              <div className="rounded-card shadow-card-hover">
                <CardImage
                  baseUrl={card.imageBaseUrl}
                  alt={`${name} (${cardNumber(card)}), Japanese card`}
                  nameJa={card.nameJa}
                  variant="detail"
                  priority
                />
              </div>
            </CardFinishViewer>
          ) : (
            <MissingCardImage nameJa={card.nameJa} />
          )}
        </div>

        <div>
          <h1
            className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
            lang={isUntranslated(card) ? "ja" : undefined}
          >
            {name}
          </h1>
          {!isUntranslated(card) && (
            <p lang="ja" className="mt-2 text-lg text-text-muted">
              {card.nameJa}
            </p>
          )}
          {NAME_NOTES[card.nameSource] && (
            <p className="mt-2 text-xs text-text-subtle">{NAME_NOTES[card.nameSource]}</p>
          )}

          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 text-sm sm:max-w-md">
            <Fact label="Set">
              <Link
                href={`/sets/${encodeURIComponent(card.set.id)}`}
                className="underline-offset-4 hover:underline"
              >
                {card.set.nameEn}
              </Link>
              <span lang="ja" className="block text-xs text-text-subtle">
                {card.set.nameJa}
              </span>
            </Fact>
            <Fact label="Number">
              <span className="font-mono">{cardNumber(card)}</span>
            </Fact>
            <Fact label="Rarity">{card.rarity?.nameEn ?? <Unknown />}</Fact>
            <Fact label="Illustrator">
              {card.illustrator ? (
                <Link
                  href={`/illustrators/${encodeURIComponent(card.illustrator.slug)}`}
                  className="underline-offset-4 hover:underline"
                >
                  {card.illustrator.name}
                </Link>
              ) : (
                <Unknown />
              )}
            </Fact>
            <Fact label="Released">{released ?? <Unknown />}</Fact>
            <Fact label="Series">{card.series.nameEn}</Fact>
            {card.pokemon.length > 0 && (
              <Fact label={card.pokemon.length > 1 ? "Pokémon" : "Pokémon"}>
                {card.pokemon.map((p, i) => (
                  <span key={p.dexId}>
                    {i > 0 && ", "}
                    <Link href={`/pokemon/${p.slug}`} className="underline-offset-4 hover:underline">
                      {p.nameEn}
                    </Link>
                  </span>
                ))}
              </Fact>
            )}
          </dl>

          {tags.length > 0 && (
            <ul aria-label="Artwork tags" className="mt-6 flex flex-wrap gap-2">
              {tags.map((tag) => (
                <li key={tag.slug}>
                  <Link
                    href={`/tags/${tag.slug}`}
                    className="inline-block rounded-full border border-border px-3 py-1 text-xs text-text-muted hover:border-accent hover:text-accent"
                  >
                    {tag.nameEn}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-10">
            <CollectionButtons cardId={card.id} />
          </div>
          <AdminCardLink cardId={card.id} />
        </div>
      </div>

      {related.samePokemon.length > 0 && card.pokemon[0] && (
        <RelatedSection
          title={`More ${card.pokemon.map((p) => p.nameEn).join(" & ")}`}
          href={`/pokemon/${card.pokemon[0].slug}`}
        >
          <CardRow cards={related.samePokemon} />
        </RelatedSection>
      )}
      {related.sameIllustrator.length > 0 && card.illustrator && (
        <RelatedSection
          title={`More by ${card.illustrator.name}`}
          href={`/illustrators/${encodeURIComponent(card.illustrator.slug)}`}
        >
          <CardRow cards={related.sameIllustrator} />
        </RelatedSection>
      )}
    </PageContainer>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs tracking-wide text-text-subtle uppercase">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function Unknown() {
  return <span className="text-text-subtle">Unknown</span>;
}

function RelatedSection({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-20">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <Link href={href} className="shrink-0 text-sm text-text-muted hover:text-text">
          View all
        </Link>
      </div>
      {children}
    </section>
  );
}
