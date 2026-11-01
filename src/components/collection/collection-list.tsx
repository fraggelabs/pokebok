import Link from "next/link";
import { redirect } from "next/navigation";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { buttonClasses, segmentOption, segmentTrack } from "@/components/ui/button";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Panel } from "@/components/ui/panel";
import { cardCount } from "@/lib/catalog/display";
import {
  applyFilters,
  filterOptions,
  parseFilters,
  type CollectionFilters,
  type Option,
} from "@/lib/collection/filters";
import { getCollection, getCounts, getSignedInUserId, type CollectionView } from "@/lib/collection/queries";

const PATHS: Record<CollectionView, string> = {
  owned: "/collection/album",
  wishlist: "/collection/wishlist",
};

/** The whole album or wishlist, with filters: what the overview's "Open your …" buttons lead to. */
export async function CollectionList({
  view,
  searchParams,
}: {
  view: CollectionView;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const path = PATHS[view];
  if (!(await getSignedInUserId())) redirect(`/auth/sign-in?next=${path}`);

  const filters = parseFilters(await searchParams);
  const [all, counts] = await Promise.all([getCollection(view), getCounts()]);
  const shown = applyFilters(all, filters);
  const filtered = shown.length !== all.length;

  return (
    <PageContainer>
      <Link
        href="/collection"
        className="inline-flex items-center gap-1 text-sm font-medium text-text-muted hover:text-text"
      >
        <ChevronLeftIcon className="size-4" aria-hidden />
        Overview
      </Link>

      <Panel
        as="header"
        tone={view === "owned" ? "var(--stage-glow-2)" : "var(--stage-glow)"}
        className="mt-4"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              {view === "owned" ? "Your collection" : "Your wishlist"}
            </h1>
            <p className="mt-2 text-text-muted">{cardCount(all.length)}</p>
          </div>
          <nav aria-label="Collection views" className={`${segmentTrack} text-sm`}>
            <ViewLink href={PATHS.owned} active={view === "owned"} label="Collection" count={counts.owned} />
            <ViewLink
              href={PATHS.wishlist}
              active={view === "wishlist"}
              label="Wishlist"
              count={counts.wishlist}
            />
          </nav>
        </div>

        {all.length > 0 ? (
          <Filters path={path} filters={filters} options={filterOptions(all)} />
        ) : (
          <EmptyState view={view} />
        )}
      </Panel>

      {all.length > 0 && (
        <>
          <p className="mt-8 mb-6 text-sm text-text-muted" aria-live="polite">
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

function ViewLink({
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
    <Link href={href} aria-current={active ? "page" : undefined} className={segmentOption}>
      {label} <span className="text-text-subtle tabular-nums">{count}</span>
    </Link>
  );
}

const field =
  "h-10 rounded-xl border border-border-strong bg-surface-raised px-3 text-sm text-text outline-none focus:border-accent";

function Filters({
  path,
  filters,
  options,
}: {
  path: string;
  filters: CollectionFilters;
  options: ReturnType<typeof filterOptions>;
}) {
  return (
    <form
      action={path}
      role="search"
      className="mt-8 flex flex-wrap items-end gap-3 rounded-2xl bg-surface-sunken/60 p-4"
    >
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-text-subtle">
        Search
        <input
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder="Name, set, number…"
          maxLength={100}
          className={field}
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
      <label className="flex w-full flex-col gap-1 text-xs text-text-subtle sm:w-auto">
        Sort
        <select name="sort" defaultValue={filters.sort} className={field}>
          <option value="recent">Recently added</option>
          <option value="set">By set</option>
        </select>
      </label>
      <div className="flex gap-2">
        <button type="submit" className={buttonClasses("primary")}>
          Apply
        </button>
        <Link href={path} className={buttonClasses("ghost")}>
          Reset
        </Link>
      </div>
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
    <label className="flex w-full flex-col gap-1 text-xs text-text-subtle sm:w-auto sm:max-w-56">
      {label}
      <select name={name} defaultValue={value ?? ""} className={field}>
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
    <div className="mt-8 rounded-2xl border border-dashed border-border-strong px-5 py-10 text-center">
      <p className="text-lg font-medium">
        {view === "owned" ? "Your album is empty." : "Your wishlist is empty."}
      </p>
      <p className="mx-auto mt-2 max-w-sm text-sm text-text-muted">
        {view === "owned"
          ? "Open any card and choose “Add to collection” to start your album."
          : "Open any card you don't own yet and choose “Add to wishlist”."}
      </p>
      <Link href="/#search" className={buttonClasses("primary", "md", "mt-6")}>
        Explore cards
      </Link>
    </div>
  );
}
