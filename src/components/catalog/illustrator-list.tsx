"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { ChevronRightIcon, SearchIcon } from "@/components/ui/icons";
import { cardCount } from "@/lib/catalog/display";
import { normalizeSearchText } from "@/lib/catalog/search";

type Illustrator = { name: string; slug: string; imageCount: number };

/** A name for filing: without leading quotes or punctuation ("Big Mama" Tagawa under B). */
const fileKey = (key: string) => key.replace(/^[^\p{L}\p{N}]+/u, "");

/** The letter an illustrator is filed under; names starting with a digit go under "#". */
function letterOf(key: string): string {
  const first = fileKey(key).charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : "#";
}

/**
 * The illustrators page below its header: a stage with the search, then the highlights (passed
 * in, rendered on the server) and every illustrator A to Z. Typing narrows it to the matching
 * names only, with the highlights hidden.
 */
export function IllustratorBrowser({
  illustrators,
  totalCards,
  children,
}: {
  illustrators: Illustrator[];
  totalCards: number;
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const indexed = useMemo(
    () =>
      illustrators
        .map((i) => ({ ...i, key: normalizeSearchText(i.name) }))
        .sort((a, b) => fileKey(a.key).localeCompare(fileKey(b.key))),
    [illustrators],
  );
  const words = normalizeSearchText(deferred).split(" ").filter(Boolean);
  const searching = words.length > 0;
  const shown = searching ? indexed.filter((i) => words.every((w) => i.key.includes(w))) : indexed;
  const groups = useMemo(() => {
    const byLetter = new Map<string, typeof shown>();
    for (const i of shown) {
      const letter = letterOf(i.key);
      byLetter.set(letter, [...(byLetter.get(letter) ?? []), i]);
    }
    return [...byLetter.entries()];
  }, [shown]);

  return (
    <div className="grid grid-cols-1 gap-6">
      <section
        aria-labelledby="illustrators-title"
        className="noise relative overflow-hidden rounded-[2rem] border border-[var(--stage-edge)] text-[var(--stage-text)] shadow-stage"
        style={{
          background:
            "radial-gradient(50% 90% at 85% 15%, var(--stage-glow-2), transparent 70%), radial-gradient(40% 80% at 10% 120%, var(--stage-glow), transparent 72%), var(--stage-base)",
        }}
      >
        <div className="px-6 py-8 sm:px-10 sm:py-10">
          <h1
            id="illustrators-title"
            className="font-display text-4xl leading-none font-extrabold tracking-[-0.03em] sm:text-5xl"
          >
            Illustrators
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-pretty opacity-80">
            The {illustrators.length} artists behind {totalCards.toLocaleString("en-US")} cards, from the
            first Base Set paintings to today&apos;s illustration rares.
          </p>
          <div className="mt-7 max-w-md">
            <label htmlFor="illustrator-filter" className="sr-only">
              Find an illustrator
            </label>
            <div className="flex items-center gap-3 rounded-full border border-border-strong bg-surface-raised px-5 py-2.5 text-text shadow-card transition focus-within:border-accent focus-within:shadow-card-hover">
              <SearchIcon className="size-5 shrink-0 text-text-subtle" />
              <input
                id="illustrator-filter"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find an illustrator…"
                autoComplete="off"
                className="w-full bg-transparent text-base outline-none placeholder:text-text-subtle"
              />
            </div>
            <p aria-live="polite" className="mt-3 px-2 text-sm opacity-75">
              {searching ? `${shown.length} of ${illustrators.length} illustrators` : ""}
            </p>
          </div>
        </div>
      </section>

      {!searching && children}

      <section aria-labelledby="all-illustrators" className="mt-4">
        <h2 id="all-illustrators" className="font-display text-3xl font-extrabold tracking-tight">
          {searching ? "Matching illustrators" : "All illustrators"}
        </h2>
        {!searching && groups.length > 1 && (
          <nav aria-label="Jump to letter" className="mt-4 flex flex-wrap gap-1.5">
            {groups.map(([letter]) => (
              <a
                key={letter}
                href={`#letter-${letter === "#" ? "0" : letter}`}
                className="grid size-9 place-items-center rounded-full border border-border bg-surface-raised font-control text-[0.9rem] font-semibold transition hover:border-accent hover:bg-accent/12 hover:text-accent"
              >
                {letter}
              </a>
            ))}
          </nav>
        )}

        {shown.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-8">
            {groups.map(([letter, artists]) => (
              <section
                key={letter}
                id={`letter-${letter === "#" ? "0" : letter}`}
                aria-label={letter === "#" ? "Names starting with a number" : letter}
                className="scroll-mt-24"
              >
                <h3 aria-hidden className="font-display text-xl font-extrabold text-accent">
                  {letter}
                </h3>
                {/* grid-cols-1 (not the implicit column), so a long name truncates instead of widening the page. */}
                <ul className="mt-1 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                  {artists.map((i) => (
                    <li key={i.slug} className="min-w-0">
                      <Link
                        href={`/illustrators/${encodeURIComponent(i.slug)}`}
                        className="group flex items-center justify-between gap-3 border-b border-border py-3 transition-colors hover:text-accent active:bg-surface-sunken/60"
                      >
                        <span className="truncate">{i.name}</span>
                        {/* The chevron marks each row as a link on touch screens, where nothing hovers. */}
                        <span className="flex shrink-0 items-center gap-1.5 text-xs text-text-subtle">
                          {cardCount(i.imageCount)}
                          <ChevronRightIcon className="size-4 text-accent transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <p className="mt-6 text-text-muted">No illustrator matches “{deferred}”.</p>
        )}
      </section>
    </div>
  );
}
