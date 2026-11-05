/**
 * TCGdex → Supabase catalog import, shared by the CLI (scripts/import-tcgdex.ts) and the daily
 * sync job (src/lib/import/daily-sync.ts). Fetching is injectable so the CLI can use a disk cache.
 * Writes are idempotent upserts on TCGdex ids.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { findSpeciesInName, slugify, sortNumber, type Species } from "@/lib/catalog/names";
import { GALLERY_PARENT_SETS } from "@/lib/catalog/gallery";
import { mapRarity, type EffectProfile, type Rarity } from "@/lib/catalog/rarity";
import { goldSecretStart, resolveEffectProfile } from "@/lib/catalog/effects";
import { normalizeSearchText } from "@/lib/catalog/search";

export const TCGDEX_API = "https://api.tcgdex.net/v2/en";
const TCGDEX_ASSETS = "https://assets.tcgdex.net/en";
/** Pokémon TCG Pocket is a digital game; its cards cannot be collected, so its series is skipped. */
export const EXCLUDED_SERIES = new Set(["tcgp"]);
const POKEAPI_NAMES =
  "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv";
const POKEAPI_SPECIES =
  "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species.csv";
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
  abbreviation?: { official?: string };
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
  trainerType?: string;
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

/** All sets except excluded series. Ids are our keys, so a set listed twice is kept once. */
export async function fetchSetList(get: FetchJson): Promise<TcgdexSetBrief[]> {
  const [raw, excluded] = await Promise.all([
    get<TcgdexSetBrief[]>(`${TCGDEX_API}/sets`),
    Promise.all(
      [...EXCLUDED_SERIES].map((id) => get<{ sets: TcgdexSetBrief[] }>(`${TCGDEX_API}/series/${id}`)),
    ),
  ]);
  const skip = new Set(excluded.flatMap((serie) => serie?.sets.map((s) => s.id) ?? []));
  return [...new Map((raw ?? []).filter((s) => !skip.has(s.id)).map((s) => [s.id, s])).values()];
}

/**
 * TCGdex lists no images for gallery cards, but serves them under the set they were printed in
 * (en/swsh/swsh10/TG01, not en/swsh/swsh10tg/TG01). findMissingImages() still checks each one.
 */
function withGalleryImages(set: TcgdexSet): TcgdexSet {
  const parent = GALLERY_PARENT_SETS[set.id];
  if (!parent) return set;
  return {
    ...set,
    cards: set.cards.map((c) => ({
      ...c,
      image: c.image ?? `${TCGDEX_ASSETS}/${set.serie.id}/${parent}/${c.localId}`,
    })),
  };
}

export async function fetchSets(get: FetchJson, ids: string[]): Promise<TcgdexSet[]> {
  const sets = await mapPool(ids, 4, (id) => get<TcgdexSet>(`${TCGDEX_API}/sets/${encodeURIComponent(id)}`));
  // Also checked here, in case a set moved into an excluded series after the list was read.
  return sets
    .filter((s): s is TcgdexSet => s !== null && !EXCLUDED_SERIES.has(s.serie.id))
    .map(withGalleryImages);
}

export async function fetchCardDetails(
  get: FetchJson,
  sets: TcgdexSet[],
  onProgress?: (done: number, total: number) => void,
): Promise<{ setId: string; card: TcgdexCard | null }[]> {
  const refs = sets.flatMap((s) => s.cards.map((c) => ({ setId: s.id, id: c.id, image: c.image })));
  let done = 0;
  return mapPool(refs, 6, async (ref) => {
    const card = await get<TcgdexCard>(`${TCGDEX_API}/cards/${encodeURIComponent(ref.id)}`);
    onProgress?.(++done, refs.length);
    return { setId: ref.setId, card: card && { ...card, image: card.image ?? ref.image } };
  });
}

/** True when TCGdex really serves the gallery image (a HEAD request; 404 means missing). */
export function imageExists(baseUrl: string): Promise<boolean> {
  return urlExists(`${baseUrl}/low.webp`);
}

/**
 * Set logos TCGdex lists but does not serve (seen: Furious Fists, Undaunted); those sets are
 * stored without a logo and show their name instead.
 */
export async function findMissingLogos(
  sets: TcgdexSet[],
  exists: (url: string) => Promise<boolean> = urlExists,
): Promise<Set<string>> {
  const missing = new Set<string>();
  await mapPool(
    sets.filter((s) => s.logo),
    8,
    async (set) => {
      if (!(await exists(`${set.logo}.webp`))) missing.add(set.id);
    },
  );
  return missing;
}

async function urlExists(url: string): Promise<boolean> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, {
      method: "HEAD",
      headers: { "User-Agent": USER_AGENT },
      cache: "no-store",
    });
    if (res.ok) return true;
    if (res.status === 404) return false;
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
  throw new Error(`Could not check ${url}`);
}

/**
 * Card ids whose image TCGdex lists but does not serve (seen: the 30th Celebration Mew cards
 * R, G and B). Such cards are stored without an image, so they are hidden instead of broken.
 */
export async function findMissingImages(
  cardDetails: { card: TcgdexCard | null }[],
  exists: (baseUrl: string) => Promise<boolean> = imageExists,
): Promise<Set<string>> {
  const withImage = cardDetails.flatMap(({ card }) => (card?.image ? [card] : []));
  const missing = new Set<string>();
  await mapPool(withImage, 8, async (card) => {
    if (!(await exists(card.image!))) missing.add(card.id);
  });
  return missing;
}

// ---------- PokeAPI species names ----------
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

/** English species names, and the species each evolves from, by Pokédex number. */
export async function loadSpecies(): Promise<Map<number, Species>> {
  const [names, details] = await Promise.all([
    fetch(POKEAPI_NAMES, { cache: "no-store" }),
    fetch(POKEAPI_SPECIES, { cache: "no-store" }),
  ]);
  if (!names.ok || !details.ok) throw new Error("Failed to download PokeAPI species data");
  const evolvesFrom = new Map<number, number>();
  for (const line of (await details.text()).split(/\r?\n/).slice(1)) {
    // id, identifier, generation_id, evolves_from_species_id, ...
    const [id, , , from] = parseCsvLine(line);
    if (from) evolvesFrom.set(Number(id), Number(from));
  }
  const ENGLISH = "9";
  const species = new Map<number, Species>();
  for (const line of (await names.text()).split(/\r?\n/).slice(1)) {
    if (!line) continue;
    const [id, lang, name] = parseCsvLine(line);
    if (lang === ENGLISH && name) {
      const dexId = Number(id);
      species.set(dexId, { dexId, nameEn: name, evolvesFromDex: evolvesFrom.get(dexId) ?? null });
    }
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
  name_en: string;
  category: "pokemon" | "trainer" | "energy";
  rarity_code: string | null;
  illustrator: string | null;
  hp: number | null;
  types: string[] | null;
  stage: string | null;
  trainer_type: string | null;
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
  seriesRows: { id: string; name_en: string; sort_order: number }[];
  setRows: {
    id: string;
    series_id: string;
    name_en: string;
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
  /** Listed by TCGdex but not served; stored without an image. */
  missingImages: string[];
  unknownRarities: Record<string, number>;
  unknownDexIds: number[];
  inferredPokedexNumbers: number;
  effects: Record<string, number>;
};

/** Series ordered by their first release, so eras list oldest to newest. */
function seriesOrder(sets: TcgdexSet[]): Map<string, number> {
  const first = new Map<string, string>();
  for (const s of sets) {
    const date = s.releaseDate ?? "9999";
    if (!first.has(s.serie.id) || date < first.get(s.serie.id)!) first.set(s.serie.id, date);
  }
  const ordered = [...first].sort((a, b) => a[1].localeCompare(b[1]));
  return new Map(ordered.map(([id], i) => [id, (i + 1) * 10]));
}

export function transform(input: {
  sets: TcgdexSet[];
  cardDetails: { setId: string; card: TcgdexCard | null }[];
  species: Map<number, Species>;
  /** From findMissingImages(); these cards are stored without an image. */
  missingImages?: Set<string>;
  /** From findMissingLogos(); these sets are stored without a logo. */
  missingLogos?: Set<string>;
}): { batch: CatalogBatch; report: ImportReport } {
  const {
    sets,
    cardDetails,
    species,
    missingImages = new Set<string>(),
    missingLogos = new Set<string>(),
  } = input;
  const unknownRarities = new Map<string, number>();
  const unknownDex = new Set<number>();
  const effects = new Map<string, number>();
  const allSpecies = [...species.values()];
  let inferredDex = 0;

  const setById = new Map(sets.map((s) => [s.id, s]));
  const setRows = sets.map((s) => {
    return {
      id: s.id,
      series_id: s.serie.id,
      name_en: s.name,
      release_date: s.releaseDate ?? null,
      card_count_official: s.cardCount?.official ?? null,
      card_count_total: s.cardCount?.total ?? null,
      card_count_listed: s.cards.length,
      // As TCGdex lists it (missing files included): the daily sync compares this number with
      // TCGdex to spot newly added images.
      card_count_with_image: s.cards.filter((c) => c.image).length,
      logo_url: s.logo && !missingLogos.has(s.id) ? s.logo : null,
      symbol_url: s.symbol ?? null,
    };
  });

  const order = seriesOrder(sets);
  const seriesRows = [...new Map(sets.map((s) => [s.serie.id, s.serie])).values()].map((serie) => ({
    id: serie.id,
    name_en: serie.name,
    sort_order: order.get(serie.id) ?? 999,
  }));

  // First pass: unique cards with their rarity, so each set's gold run can be found.
  const rarities = new Map<string, Rarity>();
  const seenCards = new Set<string>();
  const cards: { setId: string; card: TcgdexCard; rarity: ReturnType<typeof mapRarity> }[] = [];
  for (const { setId, card } of cardDetails) {
    if (!card || seenCards.has(card.id)) continue;
    seenCards.add(card.id);
    const rarity = mapRarity(card.rarity);
    if (rarity) {
      rarities.set(rarity.code, rarity);
      if (!rarity.known) unknownRarities.set(card.rarity!, (unknownRarities.get(card.rarity!) ?? 0) + 1);
    }
    cards.push({ setId, card, rarity });
  }
  const goldFrom = new Map<string, number | null>();
  for (const set of sets) {
    goldFrom.set(
      set.id,
      goldSecretStart(
        cards
          .filter((c) => c.setId === set.id)
          .map(({ card, rarity }) => ({
            name: card.name,
            rarityCode: rarity?.code ?? null,
            category: CATEGORY[card.category],
            trainerType: card.trainerType ?? null,
            localId: card.localId,
          })),
      ),
    );
  }

  const cardRows: CardRow[] = [];
  for (const { setId, card, rarity } of cards) {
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

    const abbreviation = set.abbreviation?.official;
    const searchTerms = [
      card.name,
      card.id,
      `${set.id} ${card.localId}`,
      card.localId,
      set.name,
      `${set.name} ${card.localId}`,
      abbreviation,
      abbreviation && `${abbreviation} ${card.localId}`,
      card.illustrator,
      ...cardSpecies.map((s) => s.nameEn),
    ];

    const image = card.image && !missingImages.has(card.id) ? card.image : null;
    const effect = resolveEffectProfile({
      id: card.id,
      rarityCode: rarity?.code ?? null,
      localId: card.localId,
      officialCount: set.cardCount?.official ?? null,
      variants: card.variants ?? null,
      goldFrom: goldFrom.get(setId) ?? null,
    });
    effects.set(effect, (effects.get(effect) ?? 0) + 1);

    cardRows.push({
      id: card.id,
      set_id: setId,
      local_id: card.localId,
      sort_number: sortNumber(card.localId),
      name_en: card.name,
      category,
      rarity_code: rarity?.code ?? null,
      illustrator: card.illustrator?.trim() || null,
      hp: card.hp ?? null,
      types: card.types ?? null,
      stage: card.stage ?? null,
      trainer_type: card.trainerType ?? null,
      suffix: card.suffix ?? null,
      regulation_mark: card.regulationMark ?? null,
      variants: card.variants ?? null,
      effect_profile_auto: effect,
      has_image: !!image,
      search_text: [...new Set(searchTerms.filter((t): t is string => !!t).map(normalizeSearchText))].join(
        " ",
      ),
      source_updated_at: card.updated ?? null,
      dex_ids: dexIds,
      image_base_url: image,
    });
  }

  const report: ImportReport = {
    sets: setRows.length,
    cards: cardRows.length,
    cardsWithImage: cardRows.filter((c) => c.has_image).length,
    missingImages: [...missingImages],
    unknownRarities: Object.fromEntries(unknownRarities),
    unknownDexIds: [...unknownDex],
    inferredPokedexNumbers: inferredDex,
    effects: Object.fromEntries([...effects].sort((a, b) => b[1] - a[1])),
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
export async function writeCatalog(db: AnyClient, batch: CatalogBatch, species: Map<number, Species>) {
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
        slug: slugify(s.nameEn),
        evolves_from_dex: s.evolvesFromDex ?? null,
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
