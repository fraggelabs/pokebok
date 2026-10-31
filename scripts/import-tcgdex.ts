/**
 * Full import of the Japanese card catalog from TCGdex into Supabase.
 * (Day-to-day updates run automatically, see src/lib/import/daily-sync.ts.)
 *
 *   npm run import:tcgdex              full import (needs SUPABASE_SECRET_KEY)
 *   npm run import:tcgdex -- --dry-run fetch + transform + report, no database writes
 *   ... --sets=SV2a,S12a               limit to some sets
 *   ... --refresh                      ignore the local HTTP cache
 *
 * Run a full import after editing data/set-names.tsv or data/card-names.tsv.
 * TCGdex responses are cached in .cache/tcgdex so re-runs are fast and polite.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { loadNameDictionaries } from "../src/lib/import/dictionaries";
import {
  fetchCardDetails,
  fetchJson,
  fetchSetList,
  fetchSets,
  loadSpecies,
  transform,
  writeCatalog,
  type FetchJson,
} from "../src/lib/import/tcgdex";

const CACHE_DIR = path.join(process.cwd(), ".cache", "tcgdex");
const REPORT_PATH = path.join(process.cwd(), ".cache", "import-report.json");

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const refresh = args.includes("--refresh");
const onlySets = args
  .find((a) => a.startsWith("--sets="))
  ?.slice("--sets=".length)
  .split(",");

const cachedFetch: FetchJson = async <T>(url: string) => {
  const file = path.join(CACHE_DIR, `${createHash("sha1").update(url).digest("hex")}.json`);
  if (!refresh) {
    try {
      return JSON.parse(await readFile(file, "utf8")) as T;
    } catch {
      // not cached yet
    }
  }
  const data = await fetchJson<T>(url);
  if (data !== null) await writeFile(file, JSON.stringify(data));
  return data;
};

async function main() {
  await mkdir(CACHE_DIR, { recursive: true });
  const started = Date.now();

  const [{ setNames, cardNames }, species] = await Promise.all([loadNameDictionaries(), loadSpecies()]);
  console.log(`PokeAPI species: ${species.size}`);

  const setList = await fetchSetList(cachedFetch);
  const selected = onlySets ? setList.filter((s) => onlySets.includes(s.id)) : setList;
  console.log(`TCGdex sets: ${setList.length} (importing ${selected.length})`);

  const sets = await fetchSets(
    cachedFetch,
    selected.map((s) => s.id),
  );
  const cardDetails = await fetchCardDetails(cachedFetch, sets, (done, total) => {
    if (done % 1000 === 0) console.log(`  ${done}/${total} card details`);
  });

  const { batch, report } = transform({ sets, cardDetails, species, setNames, cardNames });
  await writeFile(
    REPORT_PATH,
    JSON.stringify({ finishedAt: new Date().toISOString(), dryRun, ...report }, null, 2),
  );

  console.log(`\nSets: ${report.sets}, cards: ${report.cards}, with image: ${report.cardsWithImage}`);
  console.log(
    `English names: ${report.englishNames.all} (cards with image: ${report.englishNames.withImage})`,
  );
  console.log(`Untranslated distinct names: ${report.untranslated.length}`);
  if (report.missingSetNames.length)
    console.log(`Sets without English name: ${report.missingSetNames.length}`);
  if (report.unknownSeries.length) console.log(`Unknown series: ${report.unknownSeries.join(", ")}`);
  if (Object.keys(report.unknownRarities).length)
    console.log(`Unknown rarities: ${JSON.stringify(report.unknownRarities)}`);
  console.log(`Report: ${path.relative(process.cwd(), REPORT_PATH)}`);

  if (dryRun) {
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
    await writeCatalog(db, batch, species);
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

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
