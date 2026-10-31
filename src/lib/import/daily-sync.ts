import type { SupabaseClient } from "@supabase/supabase-js";
import {
  fetchCardDetails,
  fetchJson,
  fetchSetList,
  fetchSets,
  findMissingImages,
  findMissingLogos,
  loadSpecies,
  transform,
  writeCatalog,
  type TcgdexSet,
} from "./tcgdex";

/**
 * Daily incremental catalog sync. Compares every TCGdex set with our database and imports only
 * sets that are new or whose card list or image count changed (new releases, newly added
 * images). Stays within a card budget so it fits a single serverless invocation; anything
 * left over is picked up the next day. Each run is logged in import_runs, which also keeps the
 * Supabase project active.
 */

export type SyncResult = {
  checkedSets: number;
  changedSets: string[];
  importedSets: string[];
  deferredSets: string[];
  importedCards: number;
};

type DbSet = { id: string; card_count_listed: number; card_count_with_image: number };

/** Sets that differ from the database, newest release first. */
export function findChangedSets(remote: TcgdexSet[], local: DbSet[]): TcgdexSet[] {
  const byId = new Map(local.map((s) => [s.id, s]));
  return remote
    .filter((s) => {
      const db = byId.get(s.id);
      const withImage = s.cards.filter((c) => c.image).length;
      return !db || db.card_count_listed !== s.cards.length || db.card_count_with_image !== withImage;
    })
    .sort((a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""));
}

/** Takes whole sets in order until the card budget is used (always at least one set). */
export function planBatch(
  changed: TcgdexSet[],
  cardBudget: number,
): { now: TcgdexSet[]; later: TcgdexSet[] } {
  const now: TcgdexSet[] = [];
  let cards = 0;
  for (const set of changed) {
    if (now.length > 0 && cards + set.cards.length > cardBudget) break;
    now.push(set);
    cards += set.cards.length;
  }
  return { now, later: changed.slice(now.length) };
}

export async function runDailySync(
  db: SupabaseClient,
  options: { cardBudget?: number } = {},
): Promise<SyncResult> {
  const { data: run, error: runError } = await db
    .from("import_runs")
    .insert({ source: "tcgdex-daily" })
    .select("id")
    .single();
  if (runError) throw new Error(`import_runs: ${runError.message}`);

  try {
    const setList = await fetchSetList(fetchJson);
    const [remoteSets, local] = await Promise.all([
      fetchSets(
        fetchJson,
        setList.map((s) => s.id),
      ),
      db.from("sets").select("id, card_count_listed, card_count_with_image"),
    ]);
    if (local.error) throw new Error(`sets: ${local.error.message}`);

    const changed = findChangedSets(remoteSets, local.data as DbSet[]);
    const { now, later } = planBatch(changed, options.cardBudget ?? 1500);

    let importedCards = 0;
    if (now.length) {
      const species = await loadSpecies();
      const cardDetails = await fetchCardDetails(fetchJson, now);
      const [missingImages, missingLogos] = await Promise.all([
        findMissingImages(cardDetails),
        findMissingLogos(now),
      ]);
      const { batch } = transform({ sets: now, cardDetails, species, missingImages, missingLogos });
      await writeCatalog(db, batch, species);
      importedCards = batch.cardRows.length;
    }

    const result: SyncResult = {
      checkedSets: remoteSets.length,
      changedSets: changed.map((s) => s.id),
      importedSets: now.map((s) => s.id),
      deferredSets: later.map((s) => s.id),
      importedCards,
    };
    await db
      .from("import_runs")
      .update({ status: "succeeded", finished_at: new Date().toISOString(), stats: result })
      .eq("id", run.id);
    return result;
  } catch (error) {
    await db
      .from("import_runs")
      .update({ status: "failed", finished_at: new Date().toISOString(), error: String(error) })
      .eq("id", run.id);
    throw error;
  }
}
