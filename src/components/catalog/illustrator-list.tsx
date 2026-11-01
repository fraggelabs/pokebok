"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { ChevronRightIcon, SearchIcon } from "@/components/ui/icons";
import { cardCount } from "@/lib/catalog/display";
import { normalizeSearchText } from "@/lib/catalog/search";

type Illustrator = { name: string; slug: string; imageCount: number };

/** The illustrator index with a filter that narrows the list as you type. */
export function IllustratorList({ illustrators }: { illustrators: Illustrator[] }) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const indexed = useMemo(
    () => illustrators.map((i) => ({ ...i, key: normalizeSearchText(i.name) })),
    [illustrators],
  );
  const words = normalizeSearchText(deferred).split(" ").filter(Boolean);
  const shown = words.length ? indexed.filter((i) => words.every((w) => i.key.includes(w))) : indexed;

  return (
    <>
      <div className="mt-8 max-w-md">
        <label htmlFor="illustrator-filter" className="sr-only">
          Filter illustrators
        </label>
        <div className="flex items-center gap-3 rounded-full border border-border-strong bg-surface-raised px-5 py-2.5 focus-within:border-accent">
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
        <p aria-live="polite" className="mt-3 px-2 text-sm text-text-muted">
          {words.length
            ? `${shown.length} of ${illustrators.length} illustrators`
            : `${illustrators.length} illustrators`}
        </p>
      </div>

      {shown.length > 0 ? (
        // grid-cols-1 (not the implicit column), so a long name truncates instead of widening the page.
        <ul className="mt-8 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((i) => (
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
      ) : (
        <p className="mt-8 text-text-muted">No illustrator matches “{deferred}”.</p>
      )}
    </>
  );
}
