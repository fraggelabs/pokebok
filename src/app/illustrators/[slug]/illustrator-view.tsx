import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/layout/page-intro";
import { CardsWithPager, pageOf } from "@/components/discovery/tagged-pages";
import { describeIllustrator } from "@/lib/catalog/illustrator-profile";
import { getIllustrator, getIllustratorProfile } from "@/lib/catalog/queries";

/**
 * Built ahead at deploy (with their second page); the rest render on first visit. A fixed list of
 * the most prolific, as working it out means counting every card in each build process, which can
 * pass the database's time limit and stop the build. All of them have more than one page of cards.
 */
export const POPULAR_ILLUSTRATORS = [
  "5ban-graphics",
  "ken-sugimori",
  "mitsuhiro-arita",
  "kagemaru-himeno",
  "kouki-saitou",
  "masakazu-fukuda",
  "ryo-ueda",
  "atsuko-nishida",
  "midori-harada",
  "toyste-beach",
  "shin-nagasawa",
  "naoki-saito",
  "naoyo-kimura",
  "tomokazu-komiya",
  "akira-komayama",
  "keiji-kinebuchi",
  "kawayoo",
  "yuka-morii",
  "sumiyoshi-kizuki",
  "hajime-kusajima",
  "miki-tanaka",
  "sui",
  "kirisaki",
  "aky-cg-works",
];

/**
 * An illustrator's page: their biography on the first page, then their cards a page at a time
 * (the most prolific have drawn several hundred; page 1 at /illustrators/[slug], later pages at
 * /illustrators/[slug]/page/[n]).
 */
export async function IllustratorView({ slug, page }: { slug: string; page: number }) {
  const [illustrator, profile] = await Promise.all([getIllustrator(slug), getIllustratorProfile(slug)]);
  if (!illustrator) notFound();
  const data = pageOf(
    illustrator.cards.filter((c) => c.imageBaseUrl),
    page,
  );
  if (!data) notFound();
  const facts = page === 1 ? describeIllustrator(illustrator.name, profile?.cards ?? []) : null;

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-sm text-text-subtle">
        <Link href="/illustrators" className="link">
          Illustrators
        </Link>
      </nav>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">{illustrator.name}</h1>
      {page === 1 && (profile?.bio || facts) && (
        <div className="mt-4 max-w-2xl space-y-3 leading-relaxed text-text-muted">
          {profile?.bio && <p className="text-text">{profile.bio}</p>}
          {facts && <p>{facts}</p>}
          {profile?.bio && (
            <p className="text-xs text-text-subtle">
              Biography based on{" "}
              <a href="https://bulbapedia.bulbagarden.net/" className="link">
                Bulbapedia
              </a>{" "}
              (CC BY-NC-SA 2.5).
            </p>
          )}
        </div>
      )}
      <CardsWithPager
        data={data}
        basePath={`/illustrators/${encodeURIComponent(illustrator.slug)}`}
        empty="No cards with images by this illustrator yet."
      />
    </PageContainer>
  );
}
