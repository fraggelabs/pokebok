import Link from "next/link";
import { CardGrid } from "@/components/cards/card-tile";
import { SearchIcon } from "@/components/ui/icons";
import { searchCards } from "@/lib/catalog/queries";
import { prepareQuery } from "@/lib/catalog/search";

/** The card search, part of the homepage. Results are a ?q= query on "/". */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const firstValue = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function SearchForm({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <form id="search" action="/" role="search" className="mt-8 max-w-2xl scroll-mt-24">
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
          placeholder="Card, Pokémon, set, number or illustrator…"
          aria-describedby="search-hint"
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
      <p id="search-hint" className="mt-3 px-2 text-sm text-text-muted">
        Search by card name, Pokémon, set, card number (<span className="font-mono">151 199</span> or{" "}
        <span className="font-mono">MEW 199</span>), illustrator or what the artwork shows (
        <span className="italic">winter</span>, <span className="italic">beach</span>). Typos are fine.
      </p>
    </form>
  );
}

export async function SearchFormWithQuery({ searchParams }: { searchParams: SearchParams }) {
  return <SearchForm defaultValue={firstValue((await searchParams).q)} />;
}

/** Search results for ?q=…; renders nothing without a query, so the homepage shows as usual. */
export async function SearchResults({ searchParams }: { searchParams: SearchParams }) {
  const query = prepareQuery((await searchParams).q);
  if (!query) return null;

  const results = await searchCards(query);
  return (
    <section aria-labelledby="search-results" className="mt-12">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h2 id="search-results" className="text-2xl font-semibold tracking-tight">
          Search results
        </h2>
        <Link href="/" className="shrink-0 text-sm text-text-muted hover:text-text">
          Clear search
        </Link>
      </div>
      <p aria-live="polite" className="mb-6 text-sm text-text-muted">
        {results.length === 0
          ? "No cards found. Try another spelling, a set name or the card number."
          : `${results.length}${results.length === 120 ? "+" : ""} cards`}
      </p>
      <CardGrid cards={results} priorityCount={6} />
    </section>
  );
}
