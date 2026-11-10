/**
 * A short factual summary of an illustrator's work, built from our own catalog, so every
 * illustrator page has a description even when nothing has been written about the artist.
 */

export type IllustratorCardFacts = {
  year: number | null;
  series: string | null;
  rarityCode: string | null;
  pokemon: string[];
};

export const HIGHLIGHT_RARITIES: [code: string, singular: string, plural: string][] = [
  ["special-illustration-rare", "Special Illustration Rare", "Special Illustration Rares"],
  ["illustration-rare", "Illustration Rare", "Illustration Rares"],
];

export function list(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function top(values: string[], n: number, minCount = 2): string[] {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts]
    .filter(([, count]) => count >= minCount)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([value]) => value);
}

export function describeIllustrator(name: string, cards: IllustratorCardFacts[]): string | null {
  if (cards.length === 0) return null;
  const count = cards.length.toLocaleString("en-US");
  const years = cards.map((c) => c.year).filter((y): y is number => y !== null);
  const first = years.length ? Math.min(...years) : null;
  const last = years.length ? Math.max(...years) : null;
  const span = first && last && first !== last ? ` from ${first} to ${last}` : first ? ` in ${first}` : "";

  const seriesNames = cards.map((c) => c.series).filter((s): s is string => !!s);
  const [mainSeries] = top(seriesNames, 1, 1);
  const share = mainSeries ? seriesNames.filter((s) => s === mainSeries).length / cards.length : 0;
  // Only claim a main era when it is true: all, most (over half) or many (a quarter or more).
  const seriesPart =
    share === 1
      ? `, all in the ${mainSeries} era`
      : share > 0.5
        ? `, most of them in the ${mainSeries} era`
        : share >= 0.25
          ? `, many of them in the ${mainSeries} era`
          : "";

  const sentences = [
    `${name} has illustrated ${count} ${cards.length === 1 ? "card" : "cards"} in our catalog${span}${seriesPart}.`,
  ];

  const favorites = top(
    cards.flatMap((c) => c.pokemon),
    3,
  );
  if (favorites.length) sentences.push(`Most drawn: ${list(favorites)}.`);

  const highlights = HIGHLIGHT_RARITIES.map(([code, one, many]) => {
    const n = cards.filter((c) => c.rarityCode === code).length;
    return n ? `${n} ${n === 1 ? one : many}` : null;
  }).filter((h): h is string => !!h);
  if (highlights.length) sentences.push(`Their work includes ${list(highlights)}.`);

  return sentences.join(" ");
}
