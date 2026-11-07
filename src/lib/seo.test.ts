import { describe, expect, it } from "vitest";
import { jsonLdText } from "@/components/seo/json-ld";
import type { CardDetail } from "@/lib/catalog/queries";
import {
  breadcrumbJsonLd,
  cardDescription,
  cardJsonLd,
  pokemonDescription,
  setDescription,
  SITE_DESCRIPTION,
  SITE_TITLE,
  tagDescription,
  themeDescription,
  websiteJsonLd,
} from "./seo";

const BASE = "https://www.pokebok.com";

function card(overrides: Partial<CardDetail> = {}): CardDetail {
  return {
    id: "sv03.5-025",
    setId: "sv03.5",
    localId: "025",
    nameEn: "Pikachu",
    imageBaseUrl: "https://assets.tcgdex.net/en/sv/sv03.5/025",
    effectProfile: "none",
    stage: "Basic",
    rarityCode: "common",
    category: "Pokemon",
    rarity: { code: "common", nameEn: "Common", effectProfile: "none" },
    illustrator: { name: "Kurata So", slug: "kurata-so" },
    set: { id: "sv03.5", nameEn: "151", logoUrl: null, releaseDate: "2023-09-22", officialCount: 165 },
    series: { id: "sv", nameEn: "Scarlet & Violet" },
    pokemon: [{ dexId: 25, nameEn: "Pikachu", slug: "pikachu", evolvesFromDex: 172 }],
    hp: 60,
    types: ["Lightning"],
    regulationMark: "G",
    variants: null,
    ...overrides,
  } as CardDetail;
}

describe("cardDescription", () => {
  it("names the number, set, year, rarity and illustrator", () => {
    expect(cardDescription(card())).toBe(
      "Pikachu 025/165 from 151 (2023), Common. Illustrated by Kurata So. See the artwork, card details and value on PokeBok.",
    );
  });

  it("leaves out what the card doesn't have instead of guessing", () => {
    const text = cardDescription(
      card({
        rarity: null,
        illustrator: null,
        set: { ...card().set, releaseDate: null, officialCount: null },
      }),
    );
    expect(text).toBe("Pikachu 025 from 151. See the artwork, card details and value on PokeBok.");
  });

  it("stays within 160 characters, dropping whole sentences", () => {
    const long = card({
      nameEn: "Team Rocket's Mewtwo ex",
      set: { ...card().set, nameEn: "Scarlet & Violet—Destined Rivals Elite Trainer Box Promos" },
      illustrator: { name: "A Very Long Illustrator Name Studio", slug: "x" },
    });
    const text = cardDescription(long);
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.endsWith(".")).toBe(true);
  });
});

describe("setDescription", () => {
  it("gives the series, card count and release month", () => {
    expect(
      setDescription({
        nameEn: "151",
        seriesName: "Scarlet & Violet",
        releaseDate: "2023-09-22",
        cardCount: 207,
      }),
    ).toBe(
      "151 is a Scarlet & Violet Pokémon card set with 207 cards, released in September 2023. Browse the artwork and track your collection on PokeBok.",
    );
  });

  it("leaves out an unknown release date", () => {
    expect(setDescription({ nameEn: "X", seriesName: "Y", releaseDate: null, cardCount: 1 })).toMatch(
      /^X is a Y Pokémon card set with 1 card\./,
    );
  });
});

describe("pokemonDescription", () => {
  it("counts cards and sets", () => {
    const cards = [{ setId: "a" }, { setId: "a" }, { setId: "b" }];
    expect(pokemonDescription("Pikachu", cards)).toBe(
      "3 Pikachu Pokémon cards from 2 sets, with artwork, illustrators and details. Browse them all on PokeBok.",
    );
  });

  it("handles one card and none", () => {
    expect(pokemonDescription("Mew", [{ setId: "a" }])).toMatch(/^1 Mew Pokémon card from 1 set,/);
    expect(pokemonDescription("Mew", [])).toBe("Mew Pokémon cards on PokeBok.");
  });
});

describe("JSON-LD", () => {
  it("describes a card with its artist, set and Pokémon as links on the site", () => {
    const data = cardJsonLd(BASE, card());
    expect(data).toMatchObject({
      "@type": "VisualArtwork",
      url: `${BASE}/cards/sv03.5-025`,
      name: "Pikachu (151 025/165)",
      image: "https://assets.tcgdex.net/en/sv/sv03.5/025/high.png",
      artist: { name: "Kurata So", url: `${BASE}/illustrators/kurata-so` },
      isPartOf: { name: "151", url: `${BASE}/sets/sv03.5` },
      about: [{ name: "Pikachu", url: `${BASE}/pokemon/pikachu` }],
      datePublished: "2023-09-22",
    });
  });

  it("leaves out missing fields instead of writing empty ones", () => {
    const data = cardJsonLd(BASE, card({ imageBaseUrl: null, illustrator: null, pokemon: [] }));
    expect(data).not.toHaveProperty("image");
    expect(data).not.toHaveProperty("artist");
    expect(data).not.toHaveProperty("about");
  });

  it("numbers breadcrumbs from 1 with full URLs", () => {
    expect(breadcrumbJsonLd(BASE, [{ name: "Sets", path: "/sets" }]).itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Sets", item: `${BASE}/sets` },
    ]);
  });

  it("names the site", () => {
    expect(websiteJsonLd(BASE)).toMatchObject({ "@type": "WebSite", name: "PokeBok", url: `${BASE}/` });
  });

  it("can't close its script tag, whatever the catalog text holds", () => {
    const text = jsonLdText({ name: "</script><script>alert(1)</script>" });
    expect(text).not.toContain("<");
    expect(JSON.parse(text).name).toBe("</script><script>alert(1)</script>");
  });
});

describe("homepage", () => {
  it("says it is for Pokémon card collectors within what search results show", () => {
    expect(SITE_TITLE).toContain("Pokémon Card");
    expect(SITE_TITLE.length).toBeLessThanOrEqual(60);
    expect(SITE_DESCRIPTION).toMatch(/^For Pokémon card collectors/);
    expect(SITE_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });
});

describe("tagDescription", () => {
  it("gives the count, the tag and its own text", () => {
    expect(tagDescription("Ocean", "The open sea, waves or the coast", 1719)).toBe(
      "1,719 Pokémon cards with Ocean artwork. The open sea, waves or the coast. Browse them all on PokeBok.",
    );
  });

  it("works without a text and for one card", () => {
    expect(tagDescription("Moon", null, 1)).toBe(
      "1 Pokémon card with Moon artwork. Browse them all on PokeBok.",
    );
  });
});

describe("themeDescription", () => {
  it("uses the theme's own text when it has one", () => {
    expect(themeDescription("By the sea", "Cards with water and beaches.", 40)).toBe(
      "Cards with water and beaches. Browse them all on PokeBok.",
    );
  });

  it("falls back to the title and count", () => {
    expect(themeDescription("Night sky", null, 1234)).toBe(
      "Night sky: 1,234 Pokémon cards picked by their artwork. Browse them all on PokeBok.",
    );
  });
});
