import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * What the System page shows. import_runs is closed to the site's users, so this reads with the
 * secret key: call it only after requireAdmin(). Cache refreshes and effect updates are logged in
 * the same table as imports, under their own source.
 */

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
async function logRun(source: string, stats: Record<string, string | number>) {
  const now = new Date().toISOString();
  const { error } = await createAdminClient()
    .from("import_runs")
    .insert({ source, status: "succeeded", started_at: now, finished_at: now, stats });
  if (error) console.error(`Could not log ${source}`, error.message);
}

export function logCacheRefresh(reason: CacheRefreshReason) {
  return logRun(SOURCE.cache, { reason });
}

export function logEffectUpdate(cards: number) {
  return logRun(SOURCE.effects, { cards });
}

async function latestRun(source: string): Promise<Run | null> {
  const { data, error } = await createAdminClient()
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

export type SystemStatus = {
  sync: Run | null;
  cache: Run | null;
  effects: Run | null;
  cards: { listed: number; withImage: number };
  prices: { updatedAt: string | null; withValue: number; withLink: number };
};

export async function getSystemStatus(): Promise<SystemStatus> {
  const db = createAdminClient();
  const [sync, cache, effects, sets, latestPrice, withValue, withLink] = await Promise.all([
    latestRun(SOURCE.sync),
    latestRun(SOURCE.cache),
    latestRun(SOURCE.effects),
    db.from("sets").select("card_count_listed, card_count_with_image"),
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
  return {
    sync,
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
