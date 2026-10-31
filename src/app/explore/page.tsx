import type { Metadata } from "next";
import { Suspense } from "react";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { SearchIcon } from "@/components/ui/icons";
import { getLatestCards, searchCards } from "@/lib/catalog/queries";
import { prepareQuery } from "@/lib/catalog/search";

export const metadata: Metadata = { title: "Explore" };

export default function ExplorePage({ searchParams }: PageProps<"/explore">) {
  return (
    <PageContainer>
      <PageIntro title="Explore">
        Search Japanese cards in English or Japanese — by name, set, number or illustrator.
      </PageIntro>
      <Suspense fallback={<SearchForm />}>
        <SearchFormWithQuery searchParams={searchParams} />
      </Suspense>
      <div className="mt-10">
        <Suspense fallback={<ResultsSkeleton />}>
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </PageContainer>
  );
}

type SearchParams = PageProps<"/explore">["searchParams"];

async function SearchFormWithQuery({ searchParams }: { searchParams: SearchParams }) {
  const { q, all } = await searchParams;
  return <SearchForm defaultValue={Array.isArray(q) ? q[0] : q} includeAll={all === "1"} />;
}

function SearchForm({
  defaultValue = "",
  includeAll = false,
}: {
  defaultValue?: string;
  includeAll?: boolean;
}) {
  return (
    <form action="/explore" role="search" className="mt-8 max-w-2xl">
      <label htmlFor="q" className="sr-only">
        Search cards
      </label>
      <div className="flex items-center gap-3 rounded-full border border-border-strong bg-surface-raised px-5 py-3 focus-within:border-accent">
        <SearchIcon className="size-5 shrink-0 text-text-subtle" />
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder="Charizard, リザードン, SV2a 201, miki kudo…"
          maxLength={100}
          autoComplete="off"
          className="w-full bg-transparent text-base outline-none placeholder:text-text-subtle"
        />
        <button
          type="submit"
          className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-contrast"
        >
          Search
        </button>
      </div>
      <label className="mt-3 inline-flex items-center gap-2 text-sm text-text-muted">
        <input type="checkbox" name="all" value="1" defaultChecked={includeAll} className="accent-accent" />
        Include cards without a Japanese image
      </label>
    </form>
  );
}

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const { q, all } = await searchParams;
  const query = prepareQuery(q);

  if (!query) {
    const latest = await getLatestCards(36);
    return (
      <section aria-labelledby="latest">
        <h2 id="latest" className="mb-6 text-xl font-semibold tracking-tight">
          Latest Japanese releases
        </h2>
        <CardGrid cards={latest} priorityCount={6} />
      </section>
    );
  }

  const results = await searchCards(query, all !== "1");
  return (
    <section aria-live="polite">
      <p className="mb-6 text-sm text-text-muted">
        {results.length === 0
          ? "No cards found. Try another spelling, the Japanese name, or include cards without images."
          : `${results.length}${results.length === 120 ? "+" : ""} cards`}
      </p>
      <CardGrid cards={results} priorityCount={6} />
    </section>
  );
}

function ResultsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="aspect-card animate-pulse rounded-card bg-surface-sunken" />
      ))}
    </div>
  );
}
