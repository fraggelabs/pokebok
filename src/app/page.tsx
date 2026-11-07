import { Suspense, type ReactNode } from "react";
import { CardRow } from "@/components/cards/card-tile";
import { SetRow } from "@/components/cards/set-tile";
import { Recommendations } from "@/components/discovery/recommendations";
import {
  FeaturedIllustratorSection,
  SectionHeader,
  WeeklyThemeSection,
} from "@/components/discovery/sections";
import { HeroStage } from "@/components/home/hero-stage";
import { PageContainer } from "@/components/layout/page-intro";
import { Panel } from "@/components/ui/panel";
import { SearchForm, SearchFormWithQuery, SearchResults } from "@/components/search/card-search";
import { formatReleaseDate } from "@/lib/catalog/display";
import { JsonLd } from "@/components/seo/json-ld";
import { websiteJsonLd } from "@/lib/seo";
import { siteUrl } from "@/lib/supabase/env";
import { getLatestCards, getLatestSets, getWeeklyHand } from "@/lib/catalog/queries";
import {
  getFeaturedIllustrator,
  getHomepageSections,
  getThemeShowcase,
  getUpcomingReleases,
  getWeeklyTheme,
  type HomepageSection,
} from "@/lib/discovery/queries";

/**
 * The homepage: a stage with the search and a hand of cards drawn from the whole catalog each
 * week, then a list of sections managed in the database (homepage_sections): admins can add,
 * remove, reorder and configure them without code changes.
 */
export default async function HomePage({ searchParams }: PageProps<"/">) {
  const [sections, hand] = await Promise.all([getHomepageSections(), getWeeklyHand()]);
  const handCards = hand.length >= 3 ? hand : await getLatestCards(5);
  const rendered = await Promise.all(sections.map(renderSection));

  return (
    <PageContainer top="pt-4 sm:pt-6">
      <JsonLd data={websiteJsonLd(siteUrl())} />
      <HeroStage
        cards={handCards}
        cardsLabel="This week's hand of cards"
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

      <div className="mt-10 space-y-8 sm:mt-14 sm:space-y-10">
        {pairFeatures(sections, rendered).map((group) =>
          group.length === 2 ? (
            <div key={group[0].id} className="grid gap-8 sm:gap-10 lg:grid-cols-2">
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

const PAIRED_KINDS = new Set(["latest_sets", "latest_cards"]);

/**
 * Sections in database order, with the latest sets and latest cards paired up when they follow
 * each other (they sit side by side on wide screens); the weekly theme and the featured
 * illustrator are wide banners of their own. Empty sections are dropped.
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
      PAIRED_KINDS.has(last[0].kind) &&
      PAIRED_KINDS.has(item.kind) &&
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
      return theme ? (
        <WeeklyThemeSection theme={theme} cards={await getThemeShowcase(theme.tagSlugs)} />
      ) : null;
    }
    case "featured_illustrator": {
      const minCards = typeof section.config.minCards === "number" ? section.config.minCards : 8;
      const illustrator = await getFeaturedIllustrator(minCards);
      return illustrator ? <FeaturedIllustratorSection illustrator={illustrator} /> : null;
    }
    case "latest_sets": {
      const limit = typeof section.config.limit === "number" ? section.config.limit : 12;
      const [sets, upcoming] = await Promise.all([getLatestSets(limit), getUpcomingReleases()]);
      return (
        <Panel aria-labelledby="latest-sets" className="h-full">
          <SectionHeader id="latest-sets" title="Latest sets" href="/sets" linkLabel="All sets" />
          {upcoming.length > 0 && (
            <section aria-labelledby="coming-soon" className="mb-6">
              <h3 id="coming-soon" className="mb-2 text-sm font-medium text-accent">
                Coming soon
              </h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {upcoming.map((r) => (
                  <li
                    key={r.id}
                    className="rounded-2xl border border-dashed border-border-strong bg-surface-sunken/40 px-4 py-3"
                  >
                    <p className="font-medium">{r.nameEn}</p>
                    <p className="text-sm text-text-muted">
                      <time dateTime={r.releaseDate}>{formatReleaseDate(r.releaseDate)}</time>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <SetRow sets={sets} bleed="panel" />
        </Panel>
      );
    }
    case "latest_cards": {
      const limit = typeof section.config.limit === "number" ? section.config.limit : 24;
      return (
        <Panel aria-labelledby="latest-cards" className="h-full">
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
