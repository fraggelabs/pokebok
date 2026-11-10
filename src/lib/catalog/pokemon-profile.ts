/**
 * A short factual summary of a Pokémon's cards, built from our own catalog like an illustrator's
 * (illustrator-profile.ts), so it is always true: how many cards, over which years, who drew it
 * most and the showpieces among them.
 */
import { HIGHLIGHT_RARITIES, list, top } from "./illustrator-profile";

export type PokemonCardFacts = {
  year: number | null;
  rarityCode: string | null;
  illustrator: string | null;
};

export function describePokemon(name: string, cards: PokemonCardFacts[]): string | null {
  if (cards.length === 0) return null;
  const count = cards.length.toLocaleString("en-US");
  const years = cards.map((c) => c.year).filter((y): y is number => y !== null);
  const first = years.length ? Math.min(...years) : null;
  const last = years.length ? Math.max(...years) : null;
  const span = first && last && first !== last ? ` from ${first} to ${last}` : first ? ` in ${first}` : "";

  const sentences = [
    `${name} appears on ${count} ${cards.length === 1 ? "card" : "cards"} in our catalog${span}.`,
  ];

  // Only illustrators who drew it more than once, so a list of one-offs isn't presented as favourites.
  const artists = top(
    cards.flatMap((c) => (c.illustrator ? [c.illustrator] : [])),
    3,
  );
  if (artists.length) sentences.push(`Drawn most often by ${list(artists)}.`);

  const highlights = HIGHLIGHT_RARITIES.map(([code, one, many]) => {
    const n = cards.filter((c) => c.rarityCode === code).length;
    return n ? `${n} ${n === 1 ? one : many}` : null;
  }).filter((h): h is string => !!h);
  if (highlights.length) sentences.push(`Among them: ${list(highlights)}.`);

  return sentences.join(" ");
}
