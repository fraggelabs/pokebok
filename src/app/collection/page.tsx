import { cardCount } from "@/lib/catalog/display";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { GalleryPageSkeleton } from "@/components/layout/page-skeletons";
import {
  applyFilters,
  favoriteIllustrator,
  filterOptions,
  parseFilters,
  setProgress,
  type CollectionFilters,
  type Option,
} from "@/lib/collection/filters";
import { getCollection, getCounts, getSignedInUserId, type CollectionView } from "@/lib/collection/queries";

export const metadata: Metadata = { title: "Your collection", robots: { index: false } };

type SearchParams = PageProps<"/collection">["searchParams"];

export default function CollectionPage({ searchParams }: PageProps<"/collection">) {
  return (
    <Suspense fallback={<GalleryPageSkeleton />}>
      <Collection searchParams={searchParams} />
    </Suspense>
  );
}

async function Collection({ searchParams }: { searchParams: SearchParams }) {
  if (!(await getSignedInUserId())) redirect("/auth/sign-in?next=/collection");

  const params = await searchParams;
  const view: CollectionView = params.view === "wishlist" ? "wishlist" : "owned";
  const filters = parseFilters(params);
  const [all, counts] = await Promise.all([getCollection(view), getCounts()]);
  const shown = applyFilters(all, filters);
  const options = filterOptions(all);
  const favorite = view === "owned" ? favoriteIllustrator(all) : null;
  const progress = view === "owned" ? setProgress(all).slice(0, 6) : [];
  const filtered = shown.length !== all.length;

  return (
    <PageContainer>
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
        {view === "owned" ? "Your collection" : "Your wishlist"}
      </h1>

      <nav aria-label="Collection views" className="mt-6 flex gap-1 border-b border-border">
        <Tab href="/collection" active={view === "owned"} label="Collection" count={counts.owned} />
        <Tab
          href="/collection?view=wishlist"
          active={view === "wishlist"}
          label="Wishlist"
          count={counts.wishlist}
        />
      </nav>

      {all.length === 0 ? (
        <EmptyState view={view} />
      ) : (
        <>
          {view === "owned" && (
            <section aria-label="Statistics" className="mt-10 grid gap-8 lg:grid-cols-[1fr_2fr]">
              <dl className="grid grid-cols-2 gap-6 text-sm">
                <Stat label="Cards" value={all.length} />
                <Stat label="Sets" value={new Set(all.map((c) => c.setId)).size} />
                {favorite && (
                  <div className="col-span-2">
                    <dt className="text-xs tracking-wide text-text-subtle uppercase">Favorite illustrator</dt>
                    <dd className="mt-1">
                      <Link
                        href={`/illustrators/${favorite.slug}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {favorite.name}
                      </Link>{" "}
                      <span className="text-text-subtle">· {cardCount(favorite.count)}</span>
                    </dd>
                  </div>
                )}
              </dl>
              <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {progress.map((p) => (
                  <li key={p.setId}>
                    <Link href={`/sets/${encodeURIComponent(p.setId)}`} className="group block text-sm">
                      <span className="flex justify-between gap-3">
                        <span className="truncate group-hover:text-accent">{p.name}</span>
                        <span className="shrink-0 text-text-subtle">
                          {p.owned}/{p.total}
                        </span>
                      </span>
                      <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-surface-sunken">
                        <span
                          className="block h-full rounded-full bg-accent"
                          style={{ width: `${Math.min(100, Math.round((p.owned / (p.total || 1)) * 100))}%` }}
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <Filters view={view} filters={filters} options={options} />

          <p className="mt-6 mb-6 text-sm text-text-muted" aria-live="polite">
            {filtered ? `${shown.length} of ${all.length} cards` : `${all.length} cards`}
          </p>
          {shown.length > 0 ? (
            <CardGrid cards={shown} priorityCount={6} />
          ) : (
            <p className="text-text-muted">No cards match these filters.</p>
          )}
        </>
      )}
    </PageContainer>
  );
}

function Tab({
  href,
  active,
  label,
  count,
}: {
  href: string;
  active: boolean;
  label: string;
  count: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="-mb-px border-b-2 border-transparent px-4 py-2.5 text-sm text-text-muted hover:text-text aria-[current=page]:border-accent aria-[current=page]:text-text"
    >
      {label} <span className="text-text-subtle">{count}</span>
    </Link>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs tracking-wide text-text-subtle uppercase">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold tracking-tight">{value}</dd>
    </div>
  );
}

function Filters({
  view,
  filters,
  options,
}: {
  view: CollectionView;
  filters: CollectionFilters;
  options: ReturnType<typeof filterOptions>;
}) {
  return (
    <form action="/collection" className="mt-12 flex flex-wrap items-end gap-3" role="search">
      {view === "wishlist" && <input type="hidden" name="view" value="wishlist" />}
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-text-subtle">
        Search
        <input
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder="Name, set, number…"
          maxLength={100}
          className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-text outline-none focus:border-accent"
        />
      </label>
      <Select name="set" label="Set" value={filters.set} options={options.sets} />
      <Select name="pokemon" label="Pokémon" value={filters.pokemon} options={options.pokemon} />
      <Select
        name="illustrator"
        label="Illustrator"
        value={filters.illustrator}
        options={options.illustrators}
      />
      <Select name="rarity" label="Rarity" value={filters.rarity} options={options.rarities} />
      <label className="flex flex-col gap-1 text-xs text-text-subtle">
        Sort
        <select
          name="sort"
          defaultValue={filters.sort}
          className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-text"
        >
          <option value="recent">Recently added</option>
          <option value="set">By set</option>
        </select>
      </label>
      <button
        type="submit"
        className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-contrast"
      >
        Apply
      </button>
      <Link
        href={view === "wishlist" ? "/collection?view=wishlist" : "/collection"}
        className="px-2 py-2 text-sm text-text-muted hover:text-text"
      >
        Reset
      </Link>
    </form>
  );
}

function Select({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value?: string;
  options: Option[];
}) {
  if (options.length < 2 && !value) return null;
  return (
    <label className="flex max-w-56 flex-col gap-1 text-xs text-text-subtle">
      {label}
      <select
        name={name}
        defaultValue={value ?? ""}
        className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-text"
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label} ({o.count})
          </option>
        ))}
      </select>
    </label>
  );
}

function EmptyState({ view }: { view: CollectionView }) {
  return (
    <div className="mt-16 max-w-md">
      <p className="text-lg">{view === "owned" ? "Your album is empty." : "Your wishlist is empty."}</p>
      <p className="mt-2 text-text-muted">
        {view === "owned"
          ? "Open any card and choose “Add to collection” to start your album."
          : "Open any card you don't own yet and choose “Add to wishlist”."}
      </p>
      <Link
        href="/#search"
        className="mt-6 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-contrast hover:opacity-90"
      >
        Explore cards
      </Link>
    </div>
  );
}
