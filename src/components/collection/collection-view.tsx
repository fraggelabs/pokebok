import Form from "next/form";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { CardTile } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { buttonClasses, ButtonLink, segmentOption, segmentTrack } from "@/components/ui/button";
import { AlbumIcon, CardsIcon, ChevronRightIcon, HeartIcon } from "@/components/ui/icons";
import { cardCount, cardNumber } from "@/lib/catalog/display";
import { getSet, type CardSummary } from "@/lib/catalog/queries";
import {
  applyFilters,
  collectionHref,
  filterOptions,
  mergeNewestFirst,
  parseFilters,
  parseLocation,
  setPercent,
  setProgress,
  setSlots,
  type CollectionFilters,
  type CollectionLocation,
  type CollectionMode,
  type Option,
  type SetProgressRow,
  type SetTab,
} from "@/lib/collection/filters";
import {
  getCollection,
  getCollectionValue,
  getSignedInUserId,
  type CollectionValue,
} from "@/lib/collection/queries";
import { AutoSubmitSelect } from "./auto-submit-select";
import { CollectionStatus, MissingCardActions } from "./quick-collect";

/**
 * The collection is one page: the heading stays put, a side menu picks what to show (owned,
 * wishlist, all, or one set), and the cards sit beside it. Inside a set every card has its place,
 * with an empty slot for each one still missing. On phones the menu stacks above the cards and
 * nothing scrolls sideways.
 */
export async function CollectionView({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getSignedInUserId())) redirect("/auth/sign-in?next=/collection");

  const params = await searchParams;
  const location = parseLocation(params);
  const filters = { ...parseFilters(params), set: undefined };
  const [owned, wishlist, value, set] = await Promise.all([
    getCollection("owned"),
    getCollection("wishlist"),
    getCollectionValue(),
    location.setId ? getSet(location.setId) : null,
  ]);
  if (location.setId && !set) redirect("/collection");

  const sets = setProgress(owned, wishlist);
  const current = set ? sets.find((row) => row.setId === set.id) : undefined;
  const have = current?.owned ?? 0;

  let intro: string;
  if (set) {
    intro = `${set.nameEn}: ${have} of ${cardCount(set.cardCount)}, ${Math.max(0, set.cardCount - have)} missing.`;
  } else if (location.mode === "wishlist") {
    intro = `${cardCount(wishlist.length)} on your wishlist.`;
  } else if (location.mode === "all") {
    intro = `${cardCount(owned.length + wishlist.length)}: ${owned.length} owned and ${wishlist.length} on your wishlist.`;
  } else if (owned.length === 0) {
    intro = "Every card you own and every card you're hunting for.";
  } else {
    const setCount = new Set(owned.map((c) => c.setId)).size;
    intro = `${cardCount(owned.length, "owned")} in ${setCount} ${setCount === 1 ? "set" : "sets"}${
      filters.sort === "set" ? "." : ", newest first."
    }`;
  }

  return (
    <PageContainer top="pt-6 sm:pt-10">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-x-8 lg:gap-y-6">
        <header className="min-w-0 lg:col-start-2 lg:row-start-1">
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-[-0.03em] sm:text-5xl">
            Your collection
          </h1>
          <p className="mt-3 text-pretty text-text-muted">{intro}</p>
        </header>

        <aside
          aria-label="Your collection"
          className="grid min-w-0 content-start gap-3 lg:col-start-1 lg:row-start-2 lg:gap-4"
        >
          <Overview ownedCount={owned.length} wishlistCount={wishlist.length} value={value} />
          <SideMenu
            location={location}
            ownedCount={owned.length}
            wishlistCount={wishlist.length}
            sets={sets}
            currentSet={set?.id}
          />
        </aside>

        <div className="min-w-0 lg:col-start-2 lg:row-start-2 lg:rounded-3xl lg:border lg:border-panel-edge lg:bg-panel lg:p-6 lg:shadow-panel">
          <CollectionStatus key={`${location.mode}-${location.setId}-${location.tab}`} />
          {set ? (
            <SetCards
              cards={set.cards}
              setId={set.id}
              tab={location.tab}
              q={filters.q}
              ownedIds={new Set(owned.map((c) => c.id))}
              wishlistIds={new Set(wishlist.map((c) => c.id))}
            />
          ) : (
            <ListCards
              mode={location.mode}
              filters={filters}
              list={
                location.mode === "owned"
                  ? owned
                  : location.mode === "wishlist"
                    ? wishlist
                    : mergeNewestFirst(owned, wishlist)
              }
              wishlistIds={new Set(wishlist.map((c) => c.id))}
            />
          )}
        </div>
      </div>
    </PageContainer>
  );
}

const box = "rounded-3xl border border-panel-edge bg-panel shadow-panel";

function Overview({
  ownedCount,
  wishlistCount,
  value,
}: {
  ownedCount: number;
  wishlistCount: number;
  value: CollectionValue;
}) {
  return (
    <section aria-label="Overview" className={`${box} p-4 lg:p-6`}>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-1 lg:gap-5">
        <Stat label="Owned" count={ownedCount} worth={value?.owned} />
        <Stat label="Wishlist" count={wishlistCount} worth={value?.wishlist} />
      </dl>
      {value && (
        <p className="mt-3 text-xs leading-snug text-text-subtle lg:mt-4">
          Estimated values from Cardmarket price trends.
        </p>
      )}
    </section>
  );
}

function Stat({ label, count, worth }: { label: string; count: number; worth?: string | null }) {
  return (
    <div>
      <dt className="text-[0.8125rem] font-semibold">{label}</dt>
      <dd className="mt-0.5 font-display text-3xl leading-tight font-extrabold tracking-tight tabular-nums lg:text-4xl">
        {count.toLocaleString("en")}
      </dd>
      {worth && <dd className="text-[0.9375rem] font-medium text-text-muted tabular-nums">{worth}</dd>}
    </div>
  );
}

const MODES: {
  mode: CollectionMode;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}[] = [
  { mode: "owned", label: "Owned", icon: AlbumIcon },
  { mode: "wishlist", label: "Wishlist", icon: HeartIcon },
  { mode: "all", label: "All", icon: CardsIcon },
];

function SideMenu({
  location,
  ownedCount,
  wishlistCount,
  sets,
  currentSet,
}: {
  location: CollectionLocation;
  ownedCount: number;
  wishlistCount: number;
  sets: SetProgressRow[];
  currentSet?: string;
}) {
  const counts: Record<CollectionMode, number> = {
    owned: ownedCount,
    wishlist: wishlistCount,
    all: ownedCount + wishlistCount,
  };
  const current = sets.find((row) => row.setId === currentSet);

  return (
    <nav
      aria-label="Collection views"
      className={`grid grid-cols-3 gap-2 lg:block lg:p-2.5 lg:[&>*+*]:mt-0.5 ${box} max-lg:rounded-none max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none`}
    >
      {MODES.map(({ mode, label, icon: Icon }) => (
        <Link
          key={mode}
          href={collectionHref({ mode })}
          prefetch={false}
          aria-current={!currentSet && location.mode === mode ? "page" : undefined}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-panel-edge bg-panel px-1 text-sm font-medium transition hover:text-accent aria-[current=page]:border-text aria-[current=page]:bg-text aria-[current=page]:text-bg lg:justify-start lg:gap-2.5 lg:border-0 lg:bg-transparent lg:px-3 lg:text-[0.9375rem] lg:hover:bg-surface-sunken lg:aria-[current=page]:bg-surface-sunken lg:aria-[current=page]:text-text"
        >
          <Icon className="hidden size-[1.125rem] shrink-0 text-text-muted lg:block" aria-hidden />
          {label}
          <span className="font-normal tabular-nums opacity-75 lg:ml-auto">{counts[mode]}</span>
        </Link>
      ))}

      {sets.length > 0 && (
        <>
          {/* On phones the sets fold away behind one button; a sideways list would hide most of them. */}
          <details
            key={`${location.mode}-${currentSet}`}
            className="group col-span-3 rounded-2xl border border-panel-edge bg-panel lg:hidden"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
              <span className="truncate">
                {current
                  ? `${current.name} ${setPercent(current.owned, current.total)}%`
                  : `Your sets (${sets.length})`}
              </span>
              <ChevronRightIcon className="size-4 shrink-0 transition group-open:rotate-90" aria-hidden />
            </summary>
            <SetList sets={sets} currentSet={currentSet} className="border-t border-panel-edge p-1.5" />
          </details>

          <div className="hidden lg:block">
            <h2 className="mx-3 mt-4 mb-1.5 text-sm font-medium text-text-muted">Your sets</h2>
            <SetList sets={sets} currentSet={currentSet} />
          </div>
        </>
      )}
    </nav>
  );
}

function SetList({
  sets,
  currentSet,
  className = "",
}: {
  sets: SetProgressRow[];
  currentSet?: string;
  className?: string;
}) {
  return (
    <ul className={`grid gap-0.5 ${className}`}>
      {sets.map((row) => {
        const percent = setPercent(row.owned, row.total);
        return (
          <li key={row.setId}>
            <Link
              href={collectionHref({ setId: row.setId })}
              prefetch={false}
              aria-current={row.setId === currentSet ? "page" : undefined}
              className="block rounded-2xl px-3 py-2.5 transition hover:bg-surface-sunken aria-[current=page]:bg-surface-sunken"
            >
              <span className="flex justify-between gap-3 text-sm font-medium">
                <span className="min-w-0 truncate">{row.name}</span>
                <span className="shrink-0 font-normal text-text-muted tabular-nums">{percent}%</span>
              </span>
              <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-surface-sunken">
                <span
                  className="block h-full rounded-full bg-gradient-to-r from-accent via-fuchsia-400 to-cta"
                  style={{ width: `${percent > 0 ? Math.max(percent, 3) : 0}%` }}
                />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// Up to five cards across beside the side menu; two on phones, however narrow.
const grid =
  "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] sm:gap-x-5";
const tileSizes = "(min-width: 640px) 200px, 50vw";

const field =
  "h-11 w-full rounded-xl border border-border-strong bg-surface-raised px-3 text-base text-text outline-none focus:border-accent sm:text-sm";

function SearchField({ defaultValue }: { defaultValue?: string }) {
  return (
    <label className="min-w-48 flex-1 max-sm:basis-full">
      <span className="sr-only">Filter by name or number</span>
      <input
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Filter by name or number…"
        maxLength={100}
        className={field}
      />
    </label>
  );
}

function ListCards({
  mode,
  filters,
  list,
  wishlistIds,
}: {
  mode: CollectionMode;
  filters: CollectionFilters;
  list: Awaited<ReturnType<typeof getCollection>>;
  wishlistIds: ReadonlySet<string>;
}) {
  if (list.length === 0) return <EmptyList mode={mode} />;

  const shown = applyFilters(list, filters);
  const options = filterOptions(list);
  const active = [filters.pokemon, filters.illustrator, filters.rarity].filter(Boolean).length;

  return (
    <>
      <Form
        action="/collection"
        role="search"
        // Remounted on every change, so its fields always show the filters of the current address.
        key={`${mode}-${filters.q}-${filters.sort}-${filters.pokemon}-${filters.illustrator}-${filters.rarity}`}
        className="mb-6 flex flex-wrap items-start gap-2.5"
      >
        {mode !== "owned" && <input type="hidden" name="view" value={mode} />}
        <SearchField defaultValue={filters.q} />
        <label className="max-sm:flex-1">
          <span className="sr-only">Sort cards</span>
          <AutoSubmitSelect name="sort" defaultValue={filters.sort} className={`${field} sm:w-auto`}>
            <option value="recent">Recently added</option>
            <option value="set">By set</option>
          </AutoSubmitSelect>
        </label>
        <details className="group open:w-full" open={active > 0}>
          <summary
            className={`${buttonClasses("secondary", "md", "h-11 cursor-pointer list-none")} [&::-webkit-details-marker]:hidden`}
          >
            {active > 0 ? `Filters (${active})` : "Filters"}
          </summary>
          <div className="mt-2.5 grid gap-3 rounded-2xl bg-surface-sunken/60 p-4 sm:grid-cols-3">
            <FilterSelect name="pokemon" label="Pokémon" value={filters.pokemon} options={options.pokemon} />
            <FilterSelect
              name="illustrator"
              label="Illustrator"
              value={filters.illustrator}
              options={options.illustrators}
            />
            <FilterSelect name="rarity" label="Rarity" value={filters.rarity} options={options.rarities} />
            <Link
              href={collectionHref({ mode })}
              prefetch={false}
              className={buttonClasses("ghost", "sm", "w-fit sm:col-span-3")}
            >
              Reset filters
            </Link>
          </div>
        </details>
        <button type="submit" className="sr-only focus:not-sr-only">
          Search
        </button>
      </Form>

      {shown.length !== list.length && (
        <p className="mb-6 text-sm text-text-muted" aria-live="polite">
          {shown.length} of {cardCount(list.length)}
        </p>
      )}

      {shown.length > 0 ? (
        <ul className={grid}>
          {shown.map((card, i) => (
            <li key={card.id}>
              <CardTile
                card={card}
                sizes={tileSizes}
                priority={i < 6}
                wishlisted={mode === "all" && wishlistIds.has(card.id)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-8 text-center text-text-muted">No cards match these filters.</p>
      )}
    </>
  );
}

function FilterSelect({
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
    <label className="flex min-w-0 flex-col gap-1 text-xs text-text-subtle">
      {label}
      <AutoSubmitSelect name={name} defaultValue={value ?? ""} className={field}>
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label} ({o.count})
          </option>
        ))}
      </AutoSubmitSelect>
    </label>
  );
}

const TABS: { tab: SetTab; label: string }[] = [
  { tab: "all", label: "All" },
  { tab: "owned", label: "Owned" },
  { tab: "missing", label: "Missing" },
  { tab: "wishlist", label: "Wishlist" },
];

const TAB_EMPTY: Record<SetTab, string> = {
  all: "No cards match.",
  owned: "You don't own any cards from this set yet.",
  missing: "You own every card in this set.",
  wishlist: "No cards from this set are on your wishlist.",
};

function SetCards({
  cards,
  setId,
  tab,
  q,
  ownedIds,
  wishlistIds,
}: {
  cards: CardSummary[];
  setId: string;
  tab: SetTab;
  q?: string;
  ownedIds: ReadonlySet<string>;
  wishlistIds: ReadonlySet<string>;
}) {
  const slots = setSlots(cards, ownedIds, wishlistIds, tab, q);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-2.5">
        <nav aria-label="Show cards" className={`${segmentTrack} w-full text-sm sm:w-auto`}>
          {TABS.map((option) => (
            <Link
              key={option.tab}
              href={collectionHref({ setId, tab: option.tab, q })}
              prefetch={false}
              scroll={false}
              aria-current={tab === option.tab ? "page" : undefined}
              className={`${segmentOption} flex-1 text-center max-sm:px-1.5`}
            >
              {option.label}
            </Link>
          ))}
        </nav>
        <Form
          action="/collection"
          role="search"
          key={`${setId}-${tab}-${q}`}
          className="flex min-w-48 flex-1 gap-2.5"
        >
          <input type="hidden" name="set" value={setId} />
          {tab !== "all" && <input type="hidden" name="show" value={tab} />}
          <SearchField defaultValue={q} />
          <button type="submit" className="sr-only focus:not-sr-only">
            Search
          </button>
        </Form>
      </div>

      {slots.length > 0 ? (
        <ul className={grid}>
          {slots.map(({ card, status }) => (
            <li key={card.id}>
              {status === "missing" ? (
                <MissingSlot card={card} />
              ) : (
                <CardTile card={card} sizes={tileSizes} wishlisted={status === "wishlist"} />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-8 text-center text-text-muted">{q ? "No cards match." : TAB_EMPTY[tab]}</p>
      )}
    </>
  );
}

/** The place of a card the user doesn't have: its name and number, and the two ways to add it. */
function MissingSlot({ card }: { card: CardSummary }) {
  return (
    <>
      <div className="flex aspect-card flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-border-strong bg-surface-sunken/60">
        <MissingCardActions cardId={card.id} name={card.nameEn} />
      </div>
      <Link
        href={`/cards/${encodeURIComponent(card.id)}`}
        prefetch={false}
        className="mt-2.5 block px-0.5 text-text-muted hover:text-accent"
      >
        <p className="truncate text-sm" title={card.nameEn}>
          {card.nameEn}
        </p>
        <p className="font-mono text-[0.6875rem] text-text-subtle">{cardNumber(card)}</p>
      </Link>
    </>
  );
}

function EmptyList({ mode }: { mode: CollectionMode }) {
  const notes: Record<CollectionMode, { title: string; text: ReactNode }> = {
    owned: {
      title: "Your album is empty.",
      text: "Open any card and choose “Add to collection” to start your album.",
    },
    wishlist: {
      title: "Your wishlist is empty.",
      text: "Open any card you don't own yet and choose “Add to wishlist”.",
    },
    all: {
      title: "Your collection is empty.",
      text: "Open any card and add it to your collection or your wishlist.",
    },
  };
  return (
    <div className="rounded-2xl border border-dashed border-border-strong px-5 py-10 text-center">
      <p className="text-lg font-medium">{notes[mode].title}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm text-text-muted">{notes[mode].text}</p>
      <ButtonLink href="/#search" variant="primary" className="mt-6">
        Explore cards
      </ButtonLink>
    </div>
  );
}
