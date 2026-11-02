import Link from "next/link";
import { CardGrid } from "@/components/cards/card-tile";
import { buttonClasses } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { searchCards } from "@/lib/catalog/queries";
import { prepareQuery } from "@/lib/catalog/search";
import { SearchBar } from "./search-bar";

/** The card search, part of the homepage. Results are a ?q= query on "/". */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const firstValue = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function SearchForm({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <SearchBar id="search" inputId="q" defaultValue={defaultValue} className="mt-8 max-w-xl scroll-mt-24" />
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
    <Panel aria-labelledby="search-results" className="mt-8">
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 id="search-results" className="font-display text-3xl font-extrabold tracking-tight">
          Search results
        </h2>
        <Link href="/" className={buttonClasses("ghost", "md")}>
          Clear search
        </Link>
      </div>
      <p aria-live="polite" className="mb-8 text-sm text-text-muted">
        {results.length === 0
          ? "No cards found. Try another spelling, a set name or the card number."
          : `${results.length}${results.length === 120 ? "+" : ""} cards`}
      </p>
      <CardGrid cards={results} priorityCount={6} />
    </Panel>
  );
}
