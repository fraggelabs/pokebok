import { Suspense, type ReactNode } from "react";
import { CardRow } from "@/components/cards/card-tile";
import { SetCover, SetRow } from "@/components/cards/set-tile";
import { Recommendations } from "@/components/discovery/recommendations";
import {
  FeaturedIllustratorSection,
  SectionHeader,
  WeeklyThemeSection,
} from "@/components/discovery/sections";
import { HeroStage } from "@/components/home/hero-stage";
import { MiniHand } from "@/components/home/mini-hand";
import { SpotlightCarousel, type Spotlight } from "@/components/home/spotlight-carousel";
import { PageContainer } from "@/components/layout/page-intro";
import { Panel } from "@/components/ui/panel";
import { SearchForm, SearchFormWithQuery, SearchResults } from "@/components/search/card-search";
import { cardCount, formatReleaseDate } from "@/lib/catalog/display";
import { getLatestCards, getLatestSets } from "@/lib/catalog/queries";
import {
  getFeaturedIllustrator,
  getHomepageSections,
  getThemeShowcase,
  getWeeklyTheme,
  type HomepageSection,
} from "@/lib/discovery/queries";

/**
 * The homepage: a stage with the search and a hand of this week's cards, a strip of highlights,
 * then a list of sections managed in the database (homepage_sections): admins can add, remove,
 * reorder and configure them without code changes.
 */
export default async function HomePage({ searchParams }: PageProps<"/">) {
  const [sections, theme, illustrator, [newestSet]] = await Promise.all([
    getHomepageSections(),
    getWeeklyTheme(),
    getFeaturedIllustrator(),
    getLatestSets(1),
  ]);
  const showcase = theme ? await getThemeShowcase(theme.tagSlugs) : [];
  const handCards = showcase.length >= 3 ? showcase : await getLatestCards(5);
  const rendered = await Promise.all(sections.map(renderSection));

  const spotlights: Spotlight[] = [];
  if (theme)
    spotlights.push({
      key: "theme",
      kind: "This week's theme",
      title: theme.title,
      text: theme.description ?? `${cardCount(theme.cardCount)} with this artwork.`,
      href: `/themes/${theme.slug}`,
      action: "View theme",
      visual: <MiniHand cards={theme.cards} />,
    });
  if (newestSet)
    spotlights.push({
      key: "set",
      kind: "Newest set",
      title: newestSet.nameEn,
      text: [formatReleaseDate(newestSet.releaseDate), cardCount(newestSet.imageCount)]
        .filter(Boolean)
        .join(", "),
      href: `/sets/${encodeURIComponent(newestSet.id)}`,
      action: "View set",
      visual: <SetCover set={newestSet} className="aspect-[16/10] border border-border shadow-card" />,
    });
  if (illustrator)
    spotlights.push({
      key: "illustrator",
      kind: "Illustrator of the week",
      title: illustrator.name,
      text: `${cardCount(illustrator.cardCount)} in the catalog.`,
      href: `/illustrators/${encodeURIComponent(illustrator.slug)}`,
      action: "View cards",
      visual: <MiniHand cards={illustrator.cards} />,
    });

  return (
    <PageContainer top="pt-4 sm:pt-6">
      <HeroStage
        cards={handCards}
        cardsLabel={theme ? `${theme.title}, this week's theme` : "Latest cards"}
        search={
          // Only the search depends on the URL; everything else stays in the prerendered page.
          <Suspense fallback={<SearchForm />}>
            <SearchFormWithQuery searchParams={searchParams} />
          </Suspense>
        }
      />
      <Suspense fallback={null}>
        <SearchResults searchParams={searchParams} />
      </Suspense>

      <div className="mt-6">
        <SpotlightCarousel slides={spotlights} />
      </div>

      <div className="mt-10 space-y-8 sm:mt-14 sm:space-y-10">
        {pairFeatures(sections, rendered).map((group) =>
          group.length === 2 ? (
            <div key={group[0].id} className="grid gap-8 sm:gap-10 xl:grid-cols-2">
              {group.map((item) => (
                <div key={item.id} className="min-w-0">
                  {item.node}
                </div>
              ))}
            </div>
          ) : (
            <div key={group[0].id}>{group[0].node}</div>
          ),
        )}
      </div>
    </PageContainer>
  );
}

const FEATURE_KINDS = new Set(["weekly_theme", "featured_illustrator"]);

/**
 * Sections in database order, with a weekly theme and a featured illustrator that follow each
 * other paired up (they sit side by side on wide screens). Empty sections are dropped.
 */
function pairFeatures(sections: HomepageSection[], rendered: ReactNode[]) {
  const items = sections
    .map((s, i) => ({ id: s.id, kind: s.kind, node: rendered[i] }))
    .filter((item) => item.node);
  const groups: (typeof items)[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    const pairable =
      last?.length === 1 &&
      FEATURE_KINDS.has(last[0].kind) &&
      FEATURE_KINDS.has(item.kind) &&
      last[0].kind !== item.kind;
    if (pairable) last.push(item);
    else groups.push([item]);
  }
  return groups;
}

async function renderSection(section: HomepageSection): Promise<ReactNode> {
  switch (section.kind) {
    case "weekly_theme": {
      const theme = await getWeeklyTheme();
      return theme ? <WeeklyThemeSection theme={theme} /> : null;
    }
    case "featured_illustrator": {
      const minCards = typeof section.config.minCards === "number" ? section.config.minCards : 8;
      const illustrator = await getFeaturedIllustrator(minCards);
      return illustrator ? <FeaturedIllustratorSection illustrator={illustrator} /> : null;
    }
    case "latest_sets": {
      const limit = typeof section.config.limit === "number" ? section.config.limit : 12;
      return (
        <Panel aria-labelledby="latest-sets">
          <SectionHeader id="latest-sets" title="Latest sets" href="/sets" linkLabel="All sets" />
          <SetRow sets={await getLatestSets(limit)} bleed="panel" />
        </Panel>
      );
    }
    case "latest_cards": {
      const limit = typeof section.config.limit === "number" ? section.config.limit : 24;
      return (
        <Panel aria-labelledby="latest-cards">
          <SectionHeader id="latest-cards" title="Latest cards" />
          <CardRow cards={await getLatestCards(limit)} label="Latest cards" bleed="panel" />
        </Panel>
      );
    }
    case "recommendations":
      return <Recommendations />;
    default:
      return null;
  }
}
