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
      <PageIntro title="Explore">Search every card by name, Pokémon, set, number or illustrator.</PageIntro>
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
  const { q } = await searchParams;
  return <SearchForm defaultValue={Array.isArray(q) ? q[0] : q} />;
}

function SearchForm({ defaultValue = "" }: { defaultValue?: string }) {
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
          placeholder="Charizard, 151 199, Silver Tempest, miki kudo…"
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
    </form>
  );
}

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const { q } = await searchParams;
  const query = prepareQuery(q);

  if (!query) {
    const latest = await getLatestCards(36);
    return (
      <section aria-labelledby="latest">
        <h2 id="latest" className="mb-6 text-xl font-semibold tracking-tight">
          Latest releases
        </h2>
        <CardGrid cards={latest} priorityCount={6} />
      </section>
    );
  }

  const results = await searchCards(query);
  return (
    <section aria-live="polite">
      <p className="mb-6 text-sm text-text-muted">
        {results.length === 0
          ? "No cards found. Try another spelling, a set name or the card number."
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
