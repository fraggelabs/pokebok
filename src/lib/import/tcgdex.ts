/**
 * TCGdex → Supabase catalog import, shared by the CLI (scripts/import-tcgdex.ts) and the daily
 * sync job (src/lib/import/daily-sync.ts). Fetching is injectable so the CLI can use a disk cache.
 * Writes are idempotent upserts on TCGdex ids.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  findSpeciesInName,
  normalizeJa,
  slugify,
  sortNumber,
  translateCardName,
  type NameDictionary,
  type NameSource,
  type Species,
} from "@/lib/catalog/names";
import { mapRarity, type EffectProfile, type Rarity } from "@/lib/catalog/rarity";
import { resolveEffectProfile } from "@/lib/catalog/effects";
import { normalizeSearchText } from "@/lib/catalog/search";
import { SERIES_NAMES } from "@/lib/catalog/series";

export const TCGDEX_API = "https://api.tcgdex.net/v2/ja";
const POKEAPI_NAMES =
  "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv";
const USER_AGENT = "pokebok-import (non-commercial fan site)";

// ---------- TCGdex types (only the fields we use) ----------
export type TcgdexSetBrief = { id: string; name: string };
export type TcgdexSet = {
  id: string;
  name: string;
  logo?: string;
  symbol?: string;
  releaseDate?: string;
  serie: { id: string; name: string };
  cardCount?: { official?: number; total?: number };
  cards: { id: string; localId: string; name: string; image?: string }[];
};
export type TcgdexCard = {
  id: string;
  localId: string;
  name: string;
  image?: string;
  category: "Pokemon" | "Trainer" | "Energy";
  illustrator?: string;
  rarity?: string;
  dexId?: number[];
  hp?: number;
  types?: string[];
  stage?: string;
  suffix?: string;
  regulationMark?: string;
  variants?: Record<string, boolean>;
  updated?: string;
};

// ---------- Fetching ----------
export type FetchJson = <T>(url: string) => Promise<T | null>;

/** Plain fetch with retries; returns null for 404. */
export const fetchJson: FetchJson = async <T>(url: string) => {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, cache: "no-store" });
    if (res.status === 404) return null;
    if (res.ok) return (await res.json()) as T;
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
  throw new Error(`Failed to fetch ${url}`);
};

export async function mapPool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await fn(items[index]);
      }
    }),
  );
  return results;
}

/** TCGdex lists a few sets twice (seen: BW3a, BW8a); ids are our keys, so keep the first. */
export async function fetchSetList(get: FetchJson): Promise<TcgdexSetBrief[]> {
  const raw = (await get<TcgdexSetBrief[]>(`${TCGDEX_API}/sets`)) ?? [];
  return [...new Map(raw.map((s) => [s.id, s])).values()];
}

export async function fetchSets(get: FetchJson, ids: string[]): Promise<TcgdexSet[]> {
  const sets = await mapPool(ids, 4, (id) => get<TcgdexSet>(`${TCGDEX_API}/sets/${encodeURIComponent(id)}`));
  return sets.filter((s): s is TcgdexSet => s !== null);
}

export async function fetchCardDetails(
  get: FetchJson,
  sets: TcgdexSet[],
  onProgress?: (done: number, total: number) => void,
): Promise<{ setId: string; card: TcgdexCard | null }[]> {
  const refs = sets.flatMap((s) => s.cards.map((c) => ({ setId: s.id, id: c.id })));
  let done = 0;
  return mapPool(refs, 6, async (ref) => {
    const card = await get<TcgdexCard>(`${TCGDEX_API}/cards/${encodeURIComponent(ref.id)}`);
    onProgress?.(++done, refs.length);
    return { setId: ref.setId, card };
  });
}

// ---------- PokeAPI species names ----------
export type SpeciesWithRoma = Species & { nameRoma: string | null };

export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      cells.push(cell);
      cell = "";
    } else cell += ch;
  }
  cells.push(cell);
  return cells;
}

export async function loadSpecies(): Promise<Map<number, SpeciesWithRoma>> {
  const res = await fetch(POKEAPI_NAMES, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to download PokeAPI species names");
  const LANG = { jaHrkt: "1", roma: "2", en: "9" };
  const byDex = new Map<number, { en?: string; ja?: string; roma?: string }>();
  for (const line of (await res.text()).split(/\r?\n/).slice(1)) {
    if (!line) continue;
    const [id, lang, name] = parseCsvLine(line);
    const entry = byDex.get(Number(id)) ?? {};
    if (lang === LANG.en) entry.en = name;
    if (lang === LANG.jaHrkt) entry.ja = name;
    if (lang === LANG.roma) entry.roma = name;
    byDex.set(Number(id), entry);
  }
  const species = new Map<number, SpeciesWithRoma>();
  for (const [dexId, e] of byDex) {
    if (e.en && e.ja) species.set(dexId, { dexId, nameEn: e.en, nameJa: e.ja, nameRoma: e.roma ?? null });
  }
  return species;
}

// ---------- Transform ----------
const CATEGORY = { Pokemon: "pokemon", Trainer: "trainer", Energy: "energy" } as const;

export type CardRow = {
  id: string;
  set_id: string;
  local_id: string;
  sort_number: number | null;
  name_ja: string;
  name_en: string | null;
  name_source: NameSource;
  category: "pokemon" | "trainer" | "energy";
  rarity_code: string | null;
  illustrator: string | null;
  hp: number | null;
  types: string[] | null;
  stage: string | null;
  suffix: string | null;
  regulation_mark: string | null;
  variants: Record<string, boolean> | null;
  effect_profile_auto: EffectProfile;
  has_image: boolean;
  search_text: string;
  source_updated_at: string | null;
  dex_ids: number[];
  image_base_url: string | null;
};

export type CatalogBatch = {
  seriesRows: { id: string; name_ja: string; name_en: string; sort_order: number }[];
  setRows: {
    id: string;
    series_id: string;
    name_ja: string;
    name_en: string;
    name_source: NameSource;
    release_date: string | null;
    card_count_official: number | null;
    card_count_total: number | null;
    card_count_listed: number;
    card_count_with_image: number;
    logo_url: string | null;
    symbol_url: string | null;
  }[];
  rarities: Map<string, Rarity>;
  cardRows: CardRow[];
};

export type ImportReport = {
  sets: number;
  cards: number;
  cardsWithImage: number;
  englishNames: { all: string; withImage: string };
  missingSetNames: string[];
  unknownSeries: string[];
  unknownRarities: Record<string, number>;
  unknownDexIds: number[];
  inferredPokedexNumbers: number;
  untranslated: { nameJa: string; count: number; category: string; example: string; withImage: number }[];
};

export function transform(input: {
  sets: TcgdexSet[];
  cardDetails: { setId: string; card: TcgdexCard | null }[];
  species: Map<number, SpeciesWithRoma>;
  setNames: NameDictionary;
  cardNames: NameDictionary;
}): { batch: CatalogBatch; report: ImportReport } {
  const { sets, cardDetails, species, setNames, cardNames } = input;
  const missingSetNames: string[] = [];
  const unknownSeries = new Set<string>();
  const unknownRarities = new Map<string, number>();
  const untranslated = new Map<
    string,
    { count: number; category: string; example: string; withImage: number }
  >();
  const unknownDex = new Set<number>();
  const allSpecies = [...species.values()];
  let inferredDex = 0;

  const setById = new Map(sets.map((s) => [s.id, s]));
  const setRows = sets.map((s) => {
    const name = setNames.get(normalizeJa(s.name));
    if (!name) missingSetNames.push(`${s.id}\t${s.name}`);
    if (!SERIES_NAMES[s.serie.id]) unknownSeries.add(s.serie.id);
    return {
      id: s.id,
      series_id: s.serie.id,
      name_ja: s.name,
      name_en: name?.nameEn ?? s.name,
      name_source: name?.source ?? ("untranslated" as const),
      release_date: s.releaseDate ?? null,
      card_count_official: s.cardCount?.official ?? null,
      card_count_total: s.cardCount?.total ?? null,
      card_count_listed: s.cards.length,
      card_count_with_image: s.cards.filter((c) => c.image).length,
      logo_url: s.logo ?? null,
      symbol_url: s.symbol ?? null,
    };
  });

  const seriesRows = [...new Map(sets.map((s) => [s.serie.id, s.serie])).values()].map((serie) => ({
    id: serie.id,
    name_ja: serie.name,
    name_en: SERIES_NAMES[serie.id]?.nameEn ?? serie.name,
    sort_order: SERIES_NAMES[serie.id]?.sortOrder ?? 999,
  }));

  const rarities = new Map<string, Rarity>();
  const cardRows: CardRow[] = [];
  const seenCards = new Set<string>();
  for (const { setId, card } of cardDetails) {
    if (!card || seenCards.has(card.id)) continue;
    seenCards.add(card.id);
    const set = setById.get(setId)!;
    const category = CATEGORY[card.category];
    let dexIds = (card.dexId ?? []).filter((d) => {
      if (!species.has(d)) unknownDex.add(d);
      return species.has(d);
    });
    // Some cards lack Pokédex numbers in TCGdex; recover them from exact species names in the card name.
    if (category === "pokemon" && dexIds.length === 0) {
      dexIds = findSpeciesInName(card.name, allSpecies).map((s) => s.dexId);
      if (dexIds.length) inferredDex++;
    }
    dexIds = [...new Set(dexIds)];
    const cardSpecies = dexIds.map((d) => species.get(d)!);
    const name = translateCardName({
      nameJa: card.name,
      category,
      species: cardSpecies,
      dictionary: cardNames,
    });
    if (name.source === "untranslated") {
      const key = normalizeJa(card.name);
      const entry = untranslated.get(key) ?? { count: 0, category, example: card.id, withImage: 0 };
      entry.count++;
      if (card.image) entry.withImage++;
      untranslated.set(key, entry);
    }

    const rarity = mapRarity(card.rarity);
    if (rarity) {
      rarities.set(rarity.code, rarity);
      if (!rarity.known) unknownRarities.set(card.rarity!, (unknownRarities.get(card.rarity!) ?? 0) + 1);
    }

    const setName = setNames.get(normalizeJa(set.name));
    const searchTerms = [
      name.nameEn,
      card.name,
      card.id,
      `${set.id} ${card.localId}`,
      card.localId,
      set.name,
      setName?.nameEn,
      card.illustrator,
      ...cardSpecies.flatMap((s) => [s.nameEn, s.nameJa, species.get(s.dexId)?.nameRoma]),
    ];

    cardRows.push({
      id: card.id,
      set_id: setId,
      local_id: card.localId,
      sort_number: sortNumber(card.localId),
      name_ja: card.name,
      name_en: name.nameEn,
      name_source: name.source,
      category,
      rarity_code: rarity?.code ?? null,
      illustrator: card.illustrator?.trim() || null,
      hp: card.hp ?? null,
      types: card.types ?? null,
      stage: card.stage ?? null,
      suffix: card.suffix ?? null,
      regulation_mark: card.regulationMark ?? null,
      variants: card.variants ?? null,
      effect_profile_auto: resolveEffectProfile({
        rarityCode: rarity?.code ?? null,
        setId,
        seriesId: set.serie.id,
        localId: card.localId,
        officialCount: set.cardCount?.official ?? null,
        variants: card.variants ?? null,
      }),
      has_image: !!card.image,
      search_text: [...new Set(searchTerms.filter((t): t is string => !!t).map(normalizeSearchText))].join(
        " ",
      ),
      source_updated_at: card.updated ?? null,
      dex_ids: dexIds,
      image_base_url: card.image ?? null,
    });
  }

  const withImage = cardRows.filter((c) => c.has_image);
  const report: ImportReport = {
    sets: setRows.length,
    cards: cardRows.length,
    cardsWithImage: withImage.length,
    englishNames: {
      all: `${cardRows.filter((c) => c.name_en).length}/${cardRows.length}`,
      withImage: `${withImage.filter((c) => c.name_en).length}/${withImage.length}`,
    },
    missingSetNames,
    unknownSeries: [...unknownSeries],
    unknownRarities: Object.fromEntries(unknownRarities),
    unknownDexIds: [...unknownDex],
    inferredPokedexNumbers: inferredDex,
    untranslated: [...untranslated.entries()]
      .sort((a, b) => b[1].withImage - a[1].withImage || b[1].count - a[1].count)
      .map(([nameJa, e]) => ({ nameJa, ...e })),
  };

  return { batch: { seriesRows, setRows, rarities, cardRows }, report };
}

// ---------- Illustrator slugs ----------
/**
 * Gives new illustrators a URL slug that does not collide with existing ones. Existing
 * illustrators keep their slug, so links never change between imports.
 */
export function assignIllustratorSlugs(
  newNames: string[],
  existingSlugs: Iterable<string>,
): Map<string, string> {
  const taken = new Set(existingSlugs);
  const result = new Map<string, string>();
  for (const name of newNames) {
    const base = slugify(name) || "illustrator";
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    result.set(name, slug);
  }
  return result;
}

// ---------- Load ----------
// The catalog tables are not in every caller's generated types, so the client is used untyped here.
type AnyClient = SupabaseClient;

async function upsert(db: AnyClient, table: string, rows: object[], onConflict: string) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 500), { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

async function selectAll<T>(db: AnyClient, table: string, columns: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from(table)
      .select(columns)
      .range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...(data as T[]));
    if (data.length < 1000) return rows;
  }
}

/** Writes a batch with the secret-key client (bypasses RLS; never use from request handlers' user input). */
export async function writeCatalog(
  db: AnyClient,
  batch: CatalogBatch,
  species: Map<number, SpeciesWithRoma>,
) {
  const now = new Date().toISOString();
  await upsert(
    db,
    "series",
    batch.seriesRows.map((r) => ({ ...r, updated_at: now })),
    "id",
  );
  await upsert(
    db,
    "sets",
    batch.setRows.map((r) => ({ ...r, updated_at: now })),
    "id",
  );
  await upsert(
    db,
    "rarities",
    [...batch.rarities.values()].map((r) => ({
      code: r.code,
      name_en: r.nameEn,
      sort_order: r.sortOrder,
      effect_profile: r.effectProfile,
    })),
    "code",
  );

  const usedDex = new Set(batch.cardRows.flatMap((c) => c.dex_ids));
  await upsert(
    db,
    "pokemon",
    [...usedDex].map((d) => {
      const s = species.get(d)!;
      return {
        dex_id: d,
        name_en: s.nameEn,
        name_ja: s.nameJa,
        name_ja_roma: s.nameRoma,
        slug: slugify(s.nameEn),
      };
    }),
    "dex_id",
  );

  // Illustrators: insert only new names (existing rows and slugs stay untouched), then map names to ids.
  const existing = await selectAll<{ id: number; name: string; slug: string }>(
    db,
    "illustrators",
    "id, name, slug",
  );
  const idByName = new Map(existing.map((i) => [i.name, i.id]));
  const newNames = [
    ...new Set(batch.cardRows.map((c) => c.illustrator).filter((n): n is string => !!n && !idByName.has(n))),
  ];
  if (newNames.length) {
    const slugs = assignIllustratorSlugs(
      newNames,
      existing.map((i) => i.slug),
    );
    const { data, error } = await db
      .from("illustrators")
      .insert(newNames.map((name) => ({ name, slug: slugs.get(name) })))
      .select("id, name");
    if (error) throw new Error(`illustrators: ${error.message}`);
    for (const r of data as { id: number; name: string }[]) idByName.set(r.name, r.id);
  }

  await upsert(
    db,
    "cards",
    batch.cardRows.map(({ illustrator, dex_ids: _d, image_base_url: _i, ...card }) => ({
      ...card,
      illustrator_id: illustrator ? (idByName.get(illustrator) ?? null) : null,
      updated_at: now,
    })),
    "id",
  );

  // Replace links and images for the imported cards so removed data disappears too.
  const ids = batch.cardRows.map((c) => c.id);
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    for (const table of ["card_pokemon", "card_images"]) {
      const { error } = await db.from(table).delete().in("card_id", chunk);
      if (error) throw new Error(`${table} cleanup: ${error.message}`);
    }
  }
  await upsert(
    db,
    "card_pokemon",
    batch.cardRows.flatMap((c) => c.dex_ids.map((dex_id) => ({ card_id: c.id, dex_id }))),
    "card_id,dex_id",
  );
  await upsert(
    db,
    "card_images",
    batch.cardRows
      .filter((c) => c.image_base_url)
      .map((c) => ({ card_id: c.id, source: "tcgdex", base_url: c.image_base_url, width: 600, height: 825 })),
    "card_id,source",
  );
}
