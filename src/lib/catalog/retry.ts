/** Postgres' code for a statement cancelled by its time limit. */
const QUERY_CANCELED = "57014";

const WAITS_MS = [1000, 3000];

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs a read again if the database's time limit cancelled it. Queries that count every card can
 * pass that limit when the free database is busy, as during a build, though they normally take well
 * under a second. Any other error, or a third timeout, is returned to the caller as usual.
 */
export async function retryOnTimeout<T extends { error: { code?: string } | null }>(
  query: () => PromiseLike<T>,
  wait: (ms: number) => Promise<unknown> = pause,
): Promise<T> {
  let result = await query();
  for (const ms of WAITS_MS) {
    if (result.error?.code !== QUERY_CANCELED) break;
    await wait(ms);
    result = await query();
  }
  return result;
}
