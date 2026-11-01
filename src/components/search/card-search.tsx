import Link from "next/link";
import { CardGrid } from "@/components/cards/card-tile";
import { buttonClasses } from "@/components/ui/button";
import { SearchIcon } from "@/components/ui/icons";
import { Panel } from "@/components/ui/panel";
import { searchCards } from "@/lib/catalog/queries";
import { prepareQuery } from "@/lib/catalog/search";

/** The card search, part of the homepage. Results are a ?q= query on "/". */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const firstValue = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** One example of each kind of search; each is a link that runs it. */
const EXAMPLES = ["Charizard", "151 199", "miki kudo", "winter"];

export function SearchForm({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <form id="search" action="/" role="search" className="mt-8 max-w-xl scroll-mt-24">
      <label htmlFor="q" className="sr-only">
        Search cards
      </label>
      <div className="flex items-center gap-3 rounded-full border border-border-strong bg-surface-raised py-1.5 pr-1.5 pl-5 text-text shadow-card transition focus-within:border-accent focus-within:shadow-card-hover">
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
          className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-text-subtle"
        />
        <button type="submit" className={buttonClasses("primary", "md")}>
          Search
        </button>
      </div>
      <div id="search-hint" className="mt-4 flex flex-wrap items-center gap-2 px-1 text-sm">
        <span className="opacity-75">Try</span>
        {EXAMPLES.map((example) => (
          <Link
            key={example}
            href={`/?q=${encodeURIComponent(example)}#search`}
            className="rounded-full border border-current/15 bg-surface-raised/50 px-3 py-1 backdrop-blur transition hover:border-current/40 hover:bg-surface-raised active:scale-95"
          >
            {example}
          </Link>
        ))}
        <span className="basis-full pt-1 opacity-75">
          Names, set numbers, illustrators and what the artwork shows all work. Typos are fine.
        </span>
      </div>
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
