import { CardGrid } from "@/components/cards/card-tile";
import { searchCards } from "@/lib/catalog/queries";
import { prepareQuery } from "@/lib/catalog/search";
import { SearchBar } from "./search-bar";

/** The card search. Results are a ?q= query on "/search". */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const firstValue = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** The search box; `centered` puts it in the middle of the page (the search page). */
export function SearchForm({
  defaultValue = "",
  centered = false,
}: {
  defaultValue?: string;
  centered?: boolean;
}) {
  return (
    <SearchBar
      id="search"
      inputId="q"
      defaultValue={defaultValue}
      className={`mt-8 max-w-xl scroll-mt-24 ${centered ? "mx-auto" : ""}`}
    />
  );
}

export async function SearchFormWithQuery({
  searchParams,
  centered = false,
}: {
  searchParams: SearchParams;
  centered?: boolean;
}) {
  return <SearchForm defaultValue={firstValue((await searchParams).q)} centered={centered} />;
}

/** Search results for ?q=…; nothing without a query (the box's placeholder says what to search). */
export async function SearchResults({ searchParams }: { searchParams: SearchParams }) {
  const query = prepareQuery((await searchParams).q);
  if (!query) return null;

  const results = await searchCards(query);
  return (
    <section aria-labelledby="search-results" className="mt-10">
      <h2 id="search-results" className="sr-only">
        Search results
      </h2>
      <p aria-live="polite" className="mb-8 text-center text-sm text-text-muted">
        {results.length === 0
          ? "No cards found. Try another spelling, a set name or the card number."
          : `${results.length}${results.length === 120 ? "+" : ""} cards`}
      </p>
      <CardGrid cards={results} priorityCount={6} />
    </section>
  );
}
