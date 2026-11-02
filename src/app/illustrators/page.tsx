import type { Metadata } from "next";
import { IllustratorBrowser } from "@/components/catalog/illustrator-list";
import { ArtistTile, ProlificTile } from "@/components/catalog/illustrator-tiles";
import { FeaturedIllustratorSection, SectionHeader } from "@/components/discovery/sections";
import { PageContainer } from "@/components/layout/page-intro";
import { getIllustrators, getIllustratorShowcase } from "@/lib/catalog/queries";
import { getFeaturedIllustrator } from "@/lib/discovery/queries";

export const metadata: Metadata = { title: "Illustrators" };

/** How many of the most prolific get a large tile, and how many cards a medium tile needs. */
const PROLIFIC = 6;
const MANY_CARDS = 100;

/**
 * Illustrators in three sizes, by how many cards they made: the most prolific in large tiles
 * with three of their cards, everyone with 100 or more in smaller tiles, then all of them A to Z.
 * This week's featured illustrator comes first, as on the homepage.
 */
export default async function IllustratorsPage() {
  const illustrators = (await getIllustrators())
    .filter((i) => i.imageCount > 0)
    .map(({ name, slug, imageCount }) => ({ name, slug, imageCount }));
  // getIllustrators is ordered by card count, most first.
  const prolific = illustrators.slice(0, PROLIFIC);
  const many = illustrators.slice(PROLIFIC).filter((i) => i.imageCount >= MANY_CARDS);

  const [featured, prolificCards, manyCards] = await Promise.all([
    getFeaturedIllustrator(),
    inBatches(prolific, (i) => getIllustratorShowcase(i.slug, 3)),
    inBatches(many, (i) => getIllustratorShowcase(i.slug, 1)),
  ]);

  return (
    <PageContainer>
      <IllustratorBrowser
        illustrators={illustrators}
        totalCards={illustrators.reduce((sum, i) => sum + i.imageCount, 0)}
      >
        {featured && <FeaturedIllustratorSection illustrator={featured} />}

        <section aria-labelledby="most-prolific" className="mt-4">
          <SectionHeader id="most-prolific" title="Most prolific">
            The artists with the most cards in the catalog.
          </SectionHeader>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {prolific.map((artist, i) => (
              <ProlificTile key={artist.slug} artist={artist} cards={prolificCards[i]} index={i} />
            ))}
          </ul>
        </section>

        {many.length > 0 && (
          <section aria-labelledby="hundred-plus" className="mt-4">
            <SectionHeader id="hundred-plus" title={`${MANY_CARDS}+ cards`}>
              Illustrators with at least {MANY_CARDS} cards each.
            </SectionHeader>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {many.map((artist, i) => (
                <ArtistTile key={artist.slug} artist={artist} card={manyCards[i][0]} />
              ))}
            </ul>
          </section>
        )}
      </IllustratorBrowser>
    </PageContainer>
  );
}

/**
 * Runs the lookups a few at a time: the build renders many pages at once against the free
 * database, whose statement timeout trips when it gets too many queries together.
 */
async function inBatches<T, R>(items: T[], fn: (item: T) => Promise<R>, size = 6): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += size)
    results.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return results;
}
