import { formatReleaseDate, printedNumber } from "@/lib/catalog/display";
import { cardImageUrl } from "@/lib/catalog/images";
import type { CardDetail } from "@/lib/catalog/queries";

/**
 * Text and structured data (JSON-LD) for search engines and AI answers. Everything here is built
 * from the same fields the page shows, so it never says more than the page does: a missing field
 * is left out, not guessed.
 */

export const SITE_NAME = "PokeBok";

/** Search results cut descriptions at about 155–160 characters. */
const MAX_DESCRIPTION = 160;

function fit(sentences: string[]): string {
  let text = "";
  for (const sentence of sentences) {
    const next = text ? `${text} ${sentence}` : sentence;
    if (next.length > MAX_DESCRIPTION) break;
    text = next;
  }
  return text;
}

/** "Pikachu 025/165 from 151 (2023), Common. Illustrated by Kurata So. Artwork, details and value." */
export function cardDescription(card: CardDetail): string {
  const number = printedNumber(card.localId, card.set.officialCount);
  const year = formatReleaseDate(card.set.releaseDate, "year");
  const set = year ? `${card.set.nameEn} (${year})` : card.set.nameEn;
  const first = `${card.nameEn} ${number} from ${set}${card.rarity ? `, ${card.rarity.nameEn}` : ""}.`;
  return fit([
    first,
    ...(card.illustrator ? [`Illustrated by ${card.illustrator.name}.`] : []),
    "See the artwork, card details and value on PokeBok.",
  ]);
}

/** "151 is a Scarlet & Violet Pokémon card set with 207 cards, released in September 2023." */
export function setDescription(set: {
  nameEn: string;
  seriesName: string;
  releaseDate: string | null;
  cardCount: number;
}): string {
  const released = formatReleaseDate(set.releaseDate);
  const month = released ? released.replace(/ \d+,/, "") : null;
  const cards = set.cardCount === 1 ? "1 card" : `${set.cardCount} cards`;
  return fit([
    `${set.nameEn} is a ${set.seriesName} Pokémon card set with ${cards}${month ? `, released in ${month}` : ""}.`,
    "Browse the artwork and track your collection on PokeBok.",
  ]);
}

/** "212 Pikachu Pokémon cards from 98 sets, with artwork, illustrators and details." */
export function pokemonDescription(name: string, cards: { setId: string }[]): string {
  if (cards.length === 0) return `${name} Pokémon cards on PokeBok.`;
  const sets = new Set(cards.map((c) => c.setId)).size;
  const count = cards.length === 1 ? `1 ${name} Pokémon card` : `${cards.length} ${name} Pokémon cards`;
  const from = sets === 1 ? "from 1 set" : `from ${sets} sets`;
  return fit([`${count} ${from}, with artwork, illustrators and details.`, "Browse them all on PokeBok."]);
}

type Crumb = { name: string; path: string };

export function breadcrumbJsonLd(base: string, crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.name,
      item: `${base}${crumb.path}`,
    })),
  };
}

/**
 * A card as a VisualArtwork: schema.org has no trading-card type, and Product would ask for
 * offers and reviews that a non-commercial catalog doesn't have.
 */
export function cardJsonLd(base: string, card: CardDetail) {
  const path = `/cards/${encodeURIComponent(card.id)}`;
  const number = printedNumber(card.localId, card.set.officialCount);
  return {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    "@id": `${base}${path}`,
    url: `${base}${path}`,
    name: `${card.nameEn} (${card.set.nameEn} ${number})`,
    alternateName: card.nameEn,
    description: cardDescription(card),
    artform: "Pokémon trading card",
    identifier: card.id,
    ...(card.imageBaseUrl ? { image: cardImageUrl(card.imageBaseUrl, "high", "png") } : {}),
    ...(card.illustrator
      ? {
          artist: {
            "@type": "Person",
            name: card.illustrator.name,
            url: `${base}/illustrators/${encodeURIComponent(card.illustrator.slug)}`,
          },
        }
      : {}),
    ...(card.set.releaseDate ? { datePublished: card.set.releaseDate } : {}),
    isPartOf: {
      "@type": "CreativeWorkSeries",
      name: card.set.nameEn,
      url: `${base}/sets/${encodeURIComponent(card.set.id)}`,
    },
    ...(card.pokemon.length > 0
      ? {
          about: card.pokemon.map((p) => ({
            "@type": "Thing",
            name: p.nameEn,
            url: `${base}/pokemon/${p.slug}`,
          })),
        }
      : {}),
  };
}

/** The site itself, on the homepage: lets search engines show "PokeBok" as the site name. */
export function websiteJsonLd(base: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: "pokebok.com",
    url: `${base}/`,
    description: "Explore every Pokémon card set, discover illustrators and track your collection.",
    inLanguage: "en",
  };
}
