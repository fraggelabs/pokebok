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

export function setProgress(cards: CollectionCard[]): SetProgressRow[] {
  const bySet = new Map<string, SetProgressRow>();
  for (const c of cards) {
    const row = bySet.get(c.setId) ?? {
      setId: c.setId,
      name: c.setNameEn,
      logoUrl: c.setLogoUrl,
      owned: 0,
      total: c.setCardCount,
    };
    row.owned++;
    bySet.set(c.setId, row);
  }
  return [...bySet.values()].sort((a, b) => b.owned / (b.total || 1) - a.owned / (a.total || 1));
}

export function favoriteIllustrator(
  cards: CollectionCard[],
): { name: string; slug: string; count: number } | null {
  const top = filterOptions(cards).illustrators[0];
  return top && top.count >= 2 ? { name: top.label, slug: top.value, count: top.count } : null;
}
