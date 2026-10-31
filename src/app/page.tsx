import { Suspense, type ReactNode } from "react";
import { CardRow } from "@/components/cards/card-tile";
import { SetRow } from "@/components/cards/set-tile";
import { Recommendations } from "@/components/discovery/recommendations";
import {
  FeaturedIllustratorSection,
  SectionHeader,
  WeeklyThemeSection,
} from "@/components/discovery/sections";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { SearchForm, SearchFormWithQuery, SearchResults } from "@/components/search/card-search";
import { getLatestCards, getLatestSets } from "@/lib/catalog/queries";
import {
  getFeaturedIllustrator,
  getHomepageSections,
  getWeeklyTheme,
  type HomepageSection,
} from "@/lib/discovery/queries";

/**
 * The homepage is a list of sections managed in the database (homepage_sections): admins can
 * add, remove, reorder and configure them without code changes.
 */
export default async function HomePage({ searchParams }: PageProps<"/">) {
  const sections = await getHomepageSections();
  const rendered = await Promise.all(sections.map(renderSection));

  return (
    <PageContainer>
      <PageIntro eyebrow="Pokémon cards" title="A gallery for the cards you love.">
        Search every card, explore the sets, discover illustrators and build your own collection — with the
        artwork front and center.
      </PageIntro>
      {/* Only the search depends on the URL; the sections below stay in the prerendered page. */}
      <Suspense fallback={<SearchForm />}>
        <SearchFormWithQuery searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <SearchResults searchParams={searchParams} />
      </Suspense>

      <div className="mt-20 space-y-24">
        {rendered.map((node, i) => node && <div key={sections[i].id}>{node}</div>)}
      </div>
    </PageContainer>
  );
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
        <section aria-labelledby="latest-sets">
          <SectionHeader id="latest-sets" eyebrow="New in the catalog" title="Latest sets" href="/sets" />
          <SetRow sets={await getLatestSets(limit)} />
        </section>
      );
    }
    case "latest_cards": {
      const limit = typeof section.config.limit === "number" ? section.config.limit : 24;
      return (
        <section aria-labelledby="latest-cards">
          <SectionHeader id="latest-cards" eyebrow="Just released" title="Latest cards" />
          <CardRow cards={await getLatestCards(limit)} label="Latest cards" />
        </section>
      );
    }
    case "recommendations":
      return <Recommendations />;
    default:
      return null;
  }
}
