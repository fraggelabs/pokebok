import { normalizeSearchText } from "@/lib/catalog/search";
import type { CollectionCard } from "./queries";

/** Filtering, sorting and statistics for a user's collection (pure functions, unit-tested). */

export type CollectionFilters = {
  set?: string;
  pokemon?: string;
  illustrator?: string;
  rarity?: string;
  q?: string;
  sort?: "recent" | "set";
};

export function parseFilters(params: Record<string, string | string[] | undefined>): CollectionFilters {
  const one = (key: string) => {
    const value = params[key];
    const v = Array.isArray(value) ? value[0] : value;
    return v && v.length <= 100 ? v : undefined;
  };
  return {
    set: one("set"),
    pokemon: one("pokemon"),
    illustrator: one("illustrator"),
    rarity: one("rarity"),
    q: one("q"),
    sort: one("sort") === "set" ? "set" : "recent",
  };
}

export function applyFilters(cards: CollectionCard[], f: CollectionFilters): CollectionCard[] {
  const query = f.q ? normalizeSearchText(f.q) : "";
  const filtered = cards.filter(
    (c) =>
      (!f.set || c.setId === f.set) &&
      (!f.pokemon || c.pokemon.some((p) => p.slug === f.pokemon)) &&
      (!f.illustrator || c.illustrator?.slug === f.illustrator) &&
      (!f.rarity || c.rarity?.code === f.rarity) &&
      (!query ||
        normalizeSearchText(
          [c.nameEn, c.setNameEn, c.setId, c.localId, c.illustrator?.name].filter(Boolean).join(" "),
        ).includes(query)),
  );
  if (f.sort === "set") {
    return [...filtered].sort(
      (a, b) =>
        (b.setReleaseDate ?? "").localeCompare(a.setReleaseDate ?? "") ||
        a.setId.localeCompare(b.setId) ||
        a.localId.localeCompare(b.localId, undefined, { numeric: true }),
    );
  }
  return filtered; // already newest first
}

export type Option = { value: string; label: string; count: number };

function options<T>(
  cards: CollectionCard[],
  pick: (c: CollectionCard) => T[],
  key: (t: T) => string,
  label: (t: T) => string,
) {
  const map = new Map<string, Option>();
  for (const card of cards) {
    for (const item of pick(card)) {
      const k = key(item);
      const existing = map.get(k);
      if (existing) existing.count++;
      else map.set(k, { value: k, label: label(item), count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function filterOptions(cards: CollectionCard[]) {
  return {
    sets: options(
      cards,
      (c) => [{ id: c.setId, name: c.setNameEn }],
      (s) => s.id,
      (s) => s.name,
    ),
    pokemon: options(
      cards,
      (c) => c.pokemon,
      (p) => p.slug,
      (p) => p.nameEn,
    ),
    illustrators: options(
      cards,
      (c) => (c.illustrator ? [c.illustrator] : []),
      (i) => i.slug,
      (i) => i.name,
    ),
    rarities: options(
      cards,
      (c) => (c.rarity ? [c.rarity] : []),
      (r) => r.code,
      (r) => r.nameEn,
    ),
  };
}

export type SetProgressRow = {
  setId: string;
  name: string;
  logoUrl: string | null;
  owned: number;
  total: number;
};

/**
 * The user's sets, closest to complete first. A set with only wishlist cards is listed too (at
 * zero), so that its cards can be reached through the set.
 */
export function setProgress(owned: CollectionCard[], wishlist: CollectionCard[] = []): SetProgressRow[] {
  const bySet = new Map<string, SetProgressRow>();
  const rowFor = (c: CollectionCard) => {
    const row = bySet.get(c.setId) ?? {
      setId: c.setId,
      name: c.setNameEn,
      logoUrl: c.setLogoUrl,
      owned: 0,
      total: c.setCardCount,
    };
    bySet.set(c.setId, row);
    return row;
  };
  for (const c of owned) rowFor(c).owned++;
  for (const c of wishlist) rowFor(c);
  return [...bySet.values()].sort((a, b) => b.owned / (b.total || 1) - a.owned / (a.total || 1));
}

/** Whole percent of a set, never above 100 (the listed count can lag behind the catalog). */
export function setPercent(owned: number, total: number): number {
  return Math.min(100, Math.round((owned / (total || 1)) * 100));
}

/** Owned and wishlist cards together, newest first. */
export function mergeNewestFirst(owned: CollectionCard[], wishlist: CollectionCard[]): CollectionCard[] {
  return [...owned, ...wishlist].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}

// ---------- Where on the collection page we are ----------

export type CollectionMode = "owned" | "wishlist" | "all";
export type SetTab = "all" | "owned" | "missing" | "wishlist";

const SET_TABS: readonly string[] = ["all", "owned", "missing", "wishlist"];

export type CollectionLocation = { mode: CollectionMode; setId?: string; tab: SetTab };

/** /collection?view=wishlist|all, or /collection?set=<id>&show=<tab>; anything else is "owned". */
export function parseLocation(params: Record<string, string | string[] | undefined>): CollectionLocation {
  const one = (key: string) => {
    const value = params[key];
    const v = Array.isArray(value) ? value[0] : value;
    return v && v.length <= 100 ? v : undefined;
  };
  const view = one("view");
  const show = one("show");
  return {
    mode: view === "wishlist" || view === "all" ? view : "owned",
    setId: one("set"),
    tab: show && SET_TABS.includes(show) ? (show as SetTab) : "all",
  };
}

/** The URL of a place on the collection page; defaults are left out so the plain page stays /collection. */
export function collectionHref(place: {
  mode?: CollectionMode;
  setId?: string;
  tab?: SetTab;
  q?: string;
}): string {
  const query = new URLSearchParams();
  if (place.setId) {
    query.set("set", place.setId);
    if (place.tab && place.tab !== "all") query.set("show", place.tab);
  } else if (place.mode && place.mode !== "owned") {
    query.set("view", place.mode);
  }
  if (place.q) query.set("q", place.q);
  const text = query.toString();
  return text ? `/collection?${text}` : "/collection";
}

// ---------- A set's slots ----------

export type SlotStatus = "owned" | "wishlist" | "missing";

/** Every card of a set with what it is to this user, narrowed by the tab and the search. */
export function setSlots<C extends { id: string; nameEn: string; setId: string; localId: string }>(
  cards: C[],
  ownedIds: ReadonlySet<string>,
  wishlistIds: ReadonlySet<string>,
  tab: SetTab,
  q?: string,
): { card: C; status: SlotStatus }[] {
  const query = q ? normalizeSearchText(q) : "";
  return cards
    .map((card) => {
      const status: SlotStatus = ownedIds.has(card.id)
        ? "owned"
        : wishlistIds.has(card.id)
          ? "wishlist"
          : "missing";
      return { card, status };
    })
    .filter(({ status }) => tab === "all" || status === tab)
    .filter(
      ({ card }) =>
        !query || normalizeSearchText(`${card.nameEn} ${card.setId} ${card.localId}`).includes(query),
    );
}
