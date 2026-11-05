/**
 * The message shown after an action on the System page. It is built from the page's address, which
 * anyone can edit, so only known actions and plain numbers get through.
 */

type Params = Record<string, string | string[] | undefined>;

export type SystemResult = { tone: "ok" | "error"; message: string };

const count = (value: string | string[] | undefined) =>
  typeof value === "string" && /^\d{1,7}$/.test(value) ? Number(value) : null;

const plural = (n: number, word: string) => `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;

export function systemResult(params: Params): SystemResult | null {
  if (params.error === "sync") return { tone: "error", message: "The import failed. See the status above." };
  if (params.error === "effects") return { tone: "error", message: "The effect update failed." };
  if (params.effects === "preview" && params.changed === "1")
    return { tone: "error", message: "The list changed since you checked it. Nothing was updated." };

  if (params.done === "cache") return { tone: "ok", message: "The cache was refreshed." };
  if (params.done === "sync") {
    const cards = count(params.cards);
    const sets = count(params.sets);
    const deferred = count(params.deferred);
    if (cards === null || sets === null || deferred === null) return null;
    if (sets === 0 && deferred === 0) return { tone: "ok", message: "No new cards or images were found." };
    const later = deferred ? ` ${plural(deferred, "set")} left for the next run.` : "";
    return {
      tone: "ok",
      message: `Imported ${plural(cards, "card")} from ${plural(sets, "set")}, and refreshed the cache.${later}`,
    };
  }
  if (params.done === "effects") {
    const cards = count(params.cards);
    if (cards === null) return null;
    return { tone: "ok", message: `Updated ${plural(cards, "card")}, and refreshed the cache.` };
  }
  return null;
}
