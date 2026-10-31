/**
 * Imports the Japanese card catalog from TCGdex into Supabase.
 *
 *   npm run import:tcgdex              full import (needs SUPABASE_SECRET_KEY)
 *   npm run import:tcgdex -- --dry-run fetch + transform + report, no database writes
 *   ... --sets=SV2a,S12a               limit to some sets
 *   ... --refresh                      ignore the local HTTP cache
 *
 * Idempotent: rows are upserted by their stable ids, so re-running never creates duplicates.
 * TCGdex responses are cached in .cache/tcgdex so re-runs are fast and polite.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  findSpeciesInName,
  normalizeJa,
  parseNameTsv,
  slugify,
  sortNumber,
  translateCardName,
  type NameSource,
  type Species,
} from "../src/lib/catalog/names";
import { mapRarity, type Rarity } from "../src/lib/catalog/rarity";
import { normalizeSearchText } from "../src/lib/catalog/search";
import { SERIES_NAMES } from "../src/lib/catalog/series";

const API = "https://api.tcgdex.net/v2/ja";
const POKEAPI_NAMES =
  "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv";
const CACHE_DIR = path.join(process.cwd(), ".cache", "tcgdex");
const REPORT_PATH = path.join(process.cwd(), ".cache", "import-report.json");

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const refresh = args.includes("--refresh");
const onlySets = args
  .find((a) => a.startsWith("--sets="))
  ?.slice("--sets=".length)
  .split(",");
// Writes idempotent SQL instead of using the API (for seeding a dev database without the secret key).
const sqlOut = args.find((a) => a.startsWith("--sql-out="))?.slice("--sql-out=".length);

// ---------- TCGdex types (only the fields we use) ----------
type TcgdexSetBrief = { id: string; name: string };
type TcgdexSet = {
  id: string;
  name: string;
  logo?: string;
  symbol?: string;
  releaseDate?: string;
  serie: { id: string; name: string };
  cardCount?: { official?: number; total?: number };
  cards: { id: string; localId: string; name: string; image?: string }[];
};
type TcgdexCard = {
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

// ---------- HTTP with cache ----------
async function fetchJson<T>(url: string): Promise<T | null> {
  const key = createHash("sha1").update(url).digest("hex");
  const file = path.join(CACHE_DIR, `${key}.json`);
  if (!refresh) {
    try {
      return JSON.parse(await readFile(file, "utf8")) as T;
    } catch {
      // not cached yet
    }
  }
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": "pokebok-import (non-commercial fan site)" } });
    if (res.status === 404) return null;
    if (res.ok) {
      const data = (await res.json()) as T;
      await writeFile(file, JSON.stringify(data));
      return data;
    }
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
  throw new Error(`Failed to fetch ${url}`);
}

async function mapPool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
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

// ---------- PokeAPI species names ----------
function parseCsvLine(line: string): string[] {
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

async function loadSpecies(): Promise<Map<number, Species & { nameRoma: string | null }>> {
  const res = await fetch(POKEAPI_NAMES);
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
  const species = new Map<number, Species & { nameRoma: string | null }>();
  for (const [dexId, e] of byDex) {
    if (e.en && e.ja) species.set(dexId, { dexId, nameEn: e.en, nameJa: e.ja, nameRoma: e.roma ?? null });
  }
  return species;
}

// ---------- Transform ----------
const CATEGORY = { Pokemon: "pokemon", Trainer: "trainer", Energy: "energy" } as const;

type CardRow = {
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
  has_image: boolean;
  search_text: string;
  source_updated_at: string | null;
  dex_ids: number[];
  image_base_url: string | null;
};

async function main() {
  await mkdir(CACHE_DIR, { recursive: true });
  const started = Date.now();

  const setNames = parseNameTsv(await readFile(path.join(process.cwd(), "data", "set-names.tsv"), "utf8"));
  const cardNames = parseNameTsv(await readFile(path.join(process.cwd(), "data", "card-names.tsv"), "utf8"));
  const species = await loadSpecies();
  console.log(`PokeAPI species: ${species.size}`);

  const rawSetList = (await fetchJson<TcgdexSetBrief[]>(`${API}/sets`)) ?? [];
  // TCGdex lists a few sets twice (seen: BW3a, BW8a); ids are our keys, so keep the first.
  const setList = [...new Map(rawSetList.map((s) => [s.id, s])).values()];
  const duplicateSetIds = rawSetList.length - setList.length;
  if (duplicateSetIds) console.log(`Skipped ${duplicateSetIds} duplicate set entries from TCGdex`);
  const selected = onlySets ? setList.filter((s) => onlySets.includes(s.id)) : setList;
  console.log(`TCGdex sets: ${setList.length} (importing ${selected.length})`);

  const sets = (
    await mapPool(selected, 4, (s) => fetchJson<TcgdexSet>(`${API}/sets/${encodeURIComponent(s.id)}`))
  ).filter((s): s is TcgdexSet => s !== null);

  const cardRefs = sets.flatMap((s) => s.cards.map((c) => ({ setId: s.id, id: c.id })));
  console.log(`Fetching ${cardRefs.length} card details…`);
  let done = 0;
  const cardDetails = await mapPool(cardRefs, 6, async (ref) => {
    const card = await fetchJson<TcgdexCard>(`${API}/cards/${encodeURIComponent(ref.id)}`);
    if (++done % 1000 === 0) console.log(`  ${done}/${cardRefs.length}`);
    return { setId: ref.setId, card };
  });

  // Report collectors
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
      name_source: name?.source ?? "untranslated",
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
      has_image: !!card.image,
      search_text: [...new Set(searchTerms.filter((t): t is string => !!t).map(normalizeSearchText))].join(
        " ",
      ),
      source_updated_at: card.updated ?? null,
      dex_ids: dexIds,
      image_base_url: card.image ?? null,
    });
  }

  const translatedCount = cardRows.filter((c) => c.name_en).length;
  const withImage = cardRows.filter((c) => c.has_image);
  const report = {
    finishedAt: new Date().toISOString(),
    dryRun,
    sets: setRows.length,
    cards: cardRows.length,
    cardsWithImage: withImage.length,
    englishNames: {
      all: `${translatedCount}/${cardRows.length}`,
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
  await writeFile(REPORT_PATH, JSON.stringify(report, null, 2));

  console.log(`\nSets: ${report.sets}, cards: ${report.cards}, with image: ${report.cardsWithImage}`);
  console.log(
    `English names: ${report.englishNames.all} (cards with image: ${report.englishNames.withImage})`,
  );
  console.log(`Untranslated distinct names: ${report.untranslated.length}`);
  if (missingSetNames.length) console.log(`Sets without English name: ${missingSetNames.length}`);
  if (unknownSeries.size) console.log(`Unknown series: ${[...unknownSeries].join(", ")}`);
  if (unknownRarities.size) console.log(`Unknown rarities: ${JSON.stringify(report.unknownRarities)}`);
  console.log(`Report: ${path.relative(process.cwd(), REPORT_PATH)}`);

  if (sqlOut) {
    await writeFile(sqlOut, buildSql({ seriesRows, setRows, rarities, species, cardRows }));
    console.log(`SQL written to ${sqlOut}`);
  }

  if (dryRun || sqlOut) {
    console.log("\nDry run: nothing written to the database.");
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret)
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (.env.local).");
  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: run } = await db.from("import_runs").insert({ source: "tcgdex" }).select("id").single();
  try {
    await writeAll(db, { seriesRows, setRows, rarities, species, cardRows });
    await db
      .from("import_runs")
      .update({ status: "succeeded", finished_at: new Date().toISOString(), stats: report })
      .eq("id", run!.id);
    console.log(`\nImport finished in ${Math.round((Date.now() - started) / 1000)} s.`);
  } catch (error) {
    await db
      .from("import_runs")
      .update({ status: "failed", finished_at: new Date().toISOString(), error: String(error) })
      .eq("id", run!.id);
    throw error;
  }
}

// ---------- Load ----------
async function upsert(db: SupabaseClient, table: string, rows: object[], onConflict: string) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 500), { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

async function writeAll(
  db: SupabaseClient,
  data: {
    seriesRows: object[];
    setRows: object[];
    rarities: Map<string, Rarity>;
    species: Map<number, Species & { nameRoma: string | null }>;
    cardRows: CardRow[];
  },
) {
  const now = new Date().toISOString();
  await upsert(
    db,
    "series",
    data.seriesRows.map((r) => ({ ...r, updated_at: now })),
    "id",
  );
  await upsert(
    db,
    "sets",
    data.setRows.map((r) => ({ ...r, updated_at: now })),
    "id",
  );

  await upsert(
    db,
    "rarities",
    [...data.rarities.values()].map((r) => ({
      code: r.code,
      name_en: r.nameEn,
      sort_order: r.sortOrder,
      effect_profile: r.effectProfile,
    })),
    "code",
  );

  const usedDex = new Set(data.cardRows.flatMap((c) => c.dex_ids));
  await upsert(
    db,
    "pokemon",
    [...usedDex].map((d) => {
      const s = data.species.get(d)!;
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

  // Illustrators: upsert by name, then read back ids.
  const illustratorNames = [
    ...new Set(data.cardRows.map((c) => c.illustrator).filter((n): n is string => !!n)),
  ];
  const slugs = new Map<string, string>();
  for (const name of illustratorNames) {
    let slug = slugify(name) || `illustrator-${createHash("sha1").update(name).digest("hex").slice(0, 8)}`;
    while ([...slugs.values()].includes(slug)) slug += "-2";
    slugs.set(name, slug);
  }
  await upsert(
    db,
    "illustrators",
    illustratorNames.map((name) => ({ name, slug: slugs.get(name) })),
    "name",
  );
  const illustratorIds = new Map<string, number>();
  for (let i = 0; i < illustratorNames.length; i += 500) {
    const { data: rows, error } = await db
      .from("illustrators")
      .select("id, name")
      .in("name", illustratorNames.slice(i, i + 500));
    if (error) throw new Error(`illustrators: ${error.message}`);
    for (const r of rows) illustratorIds.set(r.name, r.id);
  }

  await upsert(
    db,
    "cards",
    data.cardRows.map(({ illustrator, dex_ids: _d, image_base_url: _i, ...card }) => ({
      ...card,
      illustrator_id: illustrator ? (illustratorIds.get(illustrator) ?? null) : null,
      updated_at: now,
    })),
    "id",
  );

  // Replace links and images for the imported cards so removed data disappears too.
  const ids = data.cardRows.map((c) => c.id);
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
    data.cardRows.flatMap((c) => c.dex_ids.map((dex_id) => ({ card_id: c.id, dex_id }))),
    "card_id,dex_id",
  );
  await upsert(
    db,
    "card_images",
    data.cardRows
      .filter((c) => c.image_base_url)
      .map((c) => ({ card_id: c.id, source: "tcgdex", base_url: c.image_base_url, width: 600, height: 825 })),
    "card_id,source",
  );
}

// ---------- SQL output ----------
function literal(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return `array[${value.map(literal).join(",")}]::text[]`;
  if (typeof value === "object") return `${literal(JSON.stringify(value))}::jsonb`;
  return `'${String(value).replace(/'/g, "''")}'`;
}

function upsertSql(table: string, rows: Record<string, unknown>[], conflict: string, update = true): string {
  if (!rows.length) return "";
  const columns = Object.keys(rows[0]);
  const values = rows.map((r) => `(${columns.map((c) => literal(r[c])).join(", ")})`).join(",\n");
  const keys = conflict.split(",");
  const action = update
    ? `do update set ${columns
        .filter((c) => !keys.includes(c))
        .map((c) => `${c} = excluded.${c}`)
        .join(", ")}`
    : "do nothing";
  return `insert into public.${table} (${columns.join(", ")}) values\n${values}\non conflict (${conflict}) ${action};\n`;
}

function buildSql(data: {
  seriesRows: Record<string, unknown>[];
  setRows: Record<string, unknown>[];
  rarities: Map<string, Rarity>;
  species: Map<number, Species & { nameRoma: string | null }>;
  cardRows: CardRow[];
}): string {
  const usedDex = [...new Set(data.cardRows.flatMap((c) => c.dex_ids))];
  const illustrators = [...new Set(data.cardRows.map((c) => c.illustrator).filter((n): n is string => !!n))];
  const ids = data.cardRows.map((c) => literal(c.id)).join(", ");
  const cards = data.cardRows.map(({ illustrator: _il, dex_ids: _d, image_base_url: _i, ...card }) => card);
  const sql = [
    upsertSql("series", data.seriesRows, "id"),
    upsertSql("sets", data.setRows, "id"),
    upsertSql(
      "rarities",
      [...data.rarities.values()].map((r) => ({
        code: r.code,
        name_en: r.nameEn,
        sort_order: r.sortOrder,
        effect_profile: r.effectProfile,
      })),
      "code",
    ),
    upsertSql(
      "pokemon",
      usedDex.map((d) => {
        const s = data.species.get(d)!;
        return {
          dex_id: d,
          name_en: s.nameEn,
          name_ja: s.nameJa,
          name_ja_roma: s.nameRoma,
          slug: slugify(s.nameEn),
        };
      }),
      "dex_id",
    ),
    upsertSql(
      "illustrators",
      illustrators.map((name) => ({ name, slug: slugify(name) })),
      "name",
      false,
    ),
    upsertSql("cards", cards, "id"),
    ...data.cardRows
      .filter((c) => c.illustrator)
      .map(
        (c) =>
          `update public.cards set illustrator_id = (select id from public.illustrators where name = ${literal(c.illustrator)}) where id = ${literal(c.id)};`,
      ),
    `delete from public.card_pokemon where card_id in (${ids});`,
    `delete from public.card_images where card_id in (${ids});`,
    upsertSql(
      "card_pokemon",
      data.cardRows.flatMap((c) => c.dex_ids.map((dex_id) => ({ card_id: c.id, dex_id }))),
      "card_id,dex_id",
      false,
    ),
    upsertSql(
      "card_images",
      data.cardRows
        .filter((c) => c.image_base_url)
        .map((c) => ({
          card_id: c.id,
          source: "tcgdex",
          base_url: c.image_base_url,
          width: 600,
          height: 825,
        })),
      "card_id,source",
    ),
  ];
  return `begin;\n${sql.filter(Boolean).join("\n")}\ncommit;\n`;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
