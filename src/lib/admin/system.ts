import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * What the System page shows. import_runs is closed to the site's users, so these need the
 * secret-key client: admin code gets it from requireAdminClient(). Cache refreshes and effect
 * updates are logged in the same table as imports, under their own source.
 */

type Db = SupabaseClient<Database>;

const SOURCE = {
  sync: "tcgdex-daily",
  cache: "cache-refresh",
  effects: "effects-apply",
} as const;

export type CacheRefreshReason = "button" | "import" | "effect update" | "card effect";

export type Run = {
  startedAt: string;
  finishedAt: string | null;
  status: string;
  stats: Record<string, unknown> | null;
  error: string | null;
};

/** Logs a finished action. Its failure must not undo or fail what was already done. */
async function logRun(db: Db, source: string, stats: Record<string, string | number>) {
  const now = new Date().toISOString();
  const { error } = await db
    .from("import_runs")
    .insert({ source, status: "succeeded", started_at: now, finished_at: now, stats });
  if (error) console.error(`Could not log ${source}`, error.message);
}

export function logCacheRefresh(db: Db, reason: CacheRefreshReason) {
  return logRun(db, SOURCE.cache, { reason });
}

export function logEffectUpdate(db: Db, cards: number) {
  return logRun(db, SOURCE.effects, { cards });
}

async function latestRun(db: Db, source: string): Promise<Run | null> {
  const { data, error } = await db
    .from("import_runs")
    .select("started_at, finished_at, status, stats, error")
    .eq("source", source)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`import_runs: ${error.message}`);
  if (!data) return null;
  return {
    startedAt: data.started_at,
    finishedAt: data.finished_at,
    status: data.status,
    stats: data.stats as Record<string, unknown> | null,
    error: data.error,
  };
}

/** A set the last import brought in: its name, cards, and how many of them TCGdex has images for. */
export type ImportedSet = { id: string; name: string; cards: number; withImage: number };

export type SystemStatus = {
  sync: Run | null;
  /** The sets of the last import, in the order it took them (newest release first). */
  importedSets: ImportedSet[];
  /** Sets left for the next run, past the import's card budget. */
  deferredSets: number;
  /** Names of the sets that got a logo from TCGdex in the last import. */
  logoSets: string[];
  cache: Run | null;
  effects: Run | null;
  cards: { listed: number; withImage: number };
  prices: { updatedAt: string | null; withValue: number; withLink: number };
};

export async function getSystemStatus(db: Db): Promise<SystemStatus> {
  const [sync, cache, effects, sets, latestPrice, withValue, withLink] = await Promise.all([
    latestRun(db, SOURCE.sync),
    latestRun(db, SOURCE.cache),
    latestRun(db, SOURCE.effects),
    db.from("sets").select("id, name_en, card_count_listed, card_count_with_image"),
    db
      .from("card_prices")
      .select("updated_at")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    db.from("card_prices").select("card_id", { count: "exact", head: true }).or("trend.gt.0,avg30.gt.0"),
    db.from("card_prices").select("card_id", { count: "exact", head: true }).not("cardmarket_id", "is", null),
  ]);
  for (const { error } of [sets, latestPrice, withValue, withLink]) {
    if (error) throw new Error(`system status: ${error.message}`);
  }
  const ids = (key: string) => {
    const value = sync?.stats?.[key];
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  };
  const setById = new Map((sets.data ?? []).map((s) => [s.id, s]));
  return {
    sync,
    importedSets: ids("importedSets").map((id) => {
      const set = setById.get(id);
      return {
        id,
        name: set?.name_en ?? id,
        cards: set?.card_count_listed ?? 0,
        withImage: set?.card_count_with_image ?? 0,
      };
    }),
    deferredSets: ids("deferredSets").length,
    logoSets: ids("logoSets").map((id) => setById.get(id)?.name_en ?? id),
    cache,
    effects,
    cards: {
      listed: (sets.data ?? []).reduce((sum, s) => sum + s.card_count_listed, 0),
      withImage: (sets.data ?? []).reduce((sum, s) => sum + s.card_count_with_image, 0),
    },
    prices: {
      updatedAt: latestPrice.data?.updated_at ?? null,
      withValue: withValue.count ?? 0,
      withLink: withLink.count ?? 0,
    },
  };
}
