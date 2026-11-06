import type { CardSummary, SeriesWithSets } from "./queries";

/** Series by their latest set, newest first; a series without any dated set comes last. */
export function newestSeriesFirst<T extends Pick<SeriesWithSets, "nameEn" | "sets">>(series: T[]): T[] {
  const latest = (s: T) =>
    s.sets.reduce((max, set) => ((set.releaseDate ?? "") > max ? (set.releaseDate as string) : max), "");
  return [...series].sort((a, b) => latest(b).localeCompare(latest(a)) || a.nameEn.localeCompare(b.nameEn));
}

/** "1 card", "12 cards". */
export function cardCount(n: number, adjective = ""): string {
  return `${n.toLocaleString("en-US")} ${adjective ? `${adjective} ` : ""}${n === 1 ? "card" : "cards"}`;
}

/**
 * A set's size: "207 (165 + 42 secret)" when it has cards numbered above its printed count, or
 * just "102". The printed count can also be higher than the cards we know of; that says nothing
 * about secret cards.
 */
export function setCardCount(listed: number, official: number | null): string {
  const secret = official ? listed - official : 0;
  return secret > 0 ? `${listed} (${official} + ${secret} secret)` : String(listed);
}

/** Card number with its set code: card "199" in set "sv03.5" → "sv03.5 199". */
export function cardNumber(card: Pick<CardSummary, "setId" | "localId">): string {
  return `${card.setId} ${card.localId}`;
}

/** Number as printed on the card: "199/165", or just "SWSH001" when the set size is unknown. */
export function printedNumber(localId: string, officialCount: number | null): string {
  return officialCount && /^\d+$/.test(localId) ? `${localId}/${officialCount}` : localId;
}

/** A card's place in its set, and the cards either side of it. Position 0: it isn't in the list. */
export function setNeighbours<T extends { id: string }>(cards: T[], id: string) {
  const index = cards.findIndex((card) => card.id === id);
  return {
    position: index + 1,
    total: cards.length,
    previous: index > 0 ? cards[index - 1] : null,
    next: index >= 0 && index < cards.length - 1 ? cards[index + 1] : null,
  };
}

export function formatReleaseDate(date: string | null, style: "long" | "year" = "long"): string | null {
  if (!date) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return style === "year"
    ? String(parsed.getUTCFullYear())
    : parsed.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}
