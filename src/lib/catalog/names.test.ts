import { describe, expect, it } from "vitest";
import {
  findSpeciesInName,
  parseNameTsv,
  slugify,
  sortNumber,
  translateCardName,
  translateEnergyName,
  translatePokemonName,
  type Species,
} from "./names";
import { mapRarity } from "./rarity";

const charmeleon: Species = { dexId: 5, nameEn: "Charmeleon", nameJa: "リザード" };
const charizard: Species = { dexId: 6, nameEn: "Charizard", nameJa: "リザードン" };
const pikachu: Species = { dexId: 25, nameEn: "Pikachu", nameJa: "ピカチュウ" };
const zekrom: Species = { dexId: 644, nameEn: "Zekrom", nameJa: "ゼクロム" };
const arceus: Species = { dexId: 493, nameEn: "Arceus", nameJa: "アルセウス" };
const clefairy: Species = { dexId: 35, nameEn: "Clefairy", nameJa: "ピッピ" };

describe("translatePokemonName", () => {
  it.each([
    ["リザードン", [charizard], "Charizard"],
    ["リザードンex", [charizard], "Charizard ex"],
    ["リザードンGX", [charizard], "Charizard-GX"],
    ["MリザードンEX", [charizard], "M Charizard-EX"],
    ["アルセウスVSTAR", [arceus], "Arceus VSTAR"],
    ["アルセウスV", [arceus], "Arceus V"],
    ["ピカチュウ&ゼクロムGX", [pikachu, zekrom], "Pikachu & Zekrom-GX"],
    ["メガリザードンXex", [charizard], "Mega Charizard X ex"],
    ["MリザードンYEX", [charizard], "M Charizard Y-EX"],
    ["かがやくリザードン", [charizard], "Radiant Charizard"],
    ["わるいリザードン", [charizard], "Dark Charizard"],
    ["リーリエのピッピex", [clefairy], "Lillie's Clefairy ex"],
    ["ロケット団のリザードン", [charizard], "Team Rocket's Charizard"],
  ])("%s → %s", (ja, species, en) => {
    expect(translatePokemonName(ja, species)).toEqual({ nameEn: en, source: "auto" });
  });

  it("accepts a space between a regional prefix and the species", () => {
    expect(translatePokemonName("アローラ リザードン", [charizard]).nameEn).toBe("Alolan Charizard");
  });

  it("matches the longest species name, not a prefix of it", () => {
    expect(translatePokemonName("リザードン", [charmeleon, charizard]).nameEn).toBe("Charizard");
  });

  it("normalizes full-width letters before matching", () => {
    expect(translatePokemonName("リザードンＥＸ", [charizard]).nameEn).toBe("Charizard-EX");
  });

  it("refuses to guess when part of the name is unknown", () => {
    expect(translatePokemonName("ふしぎなリザードン", [charizard])).toEqual({
      nameEn: null,
      source: "untranslated",
    });
    expect(translatePokemonName("リザードンXYZ", [charizard]).nameEn).toBeNull();
    expect(translatePokemonName("リザードン", []).nameEn).toBeNull();
  });
});

describe("findSpeciesInName", () => {
  const mew: Species = { dexId: 151, nameEn: "Mew", nameJa: "ミュウ" };
  const mewtwo: Species = { dexId: 150, nameEn: "Mewtwo", nameJa: "ミュウツー" };
  const all = [mew, mewtwo, charmeleon, charizard, pikachu, zekrom];

  it("finds the longest species name at each position", () => {
    expect(findSpeciesInName("ミュウツーex", all)).toEqual([mewtwo]);
    expect(findSpeciesInName("リザードンex", all)).toEqual([charizard]);
  });

  it("finds every species in TAG TEAM names", () => {
    expect(findSpeciesInName("ピカチュウ&ゼクロムGX", all)).toEqual([pikachu, zekrom]);
  });

  it("finds nothing in trainer names", () => {
    expect(findSpeciesInName("ハイパーボール", all)).toEqual([]);
  });
});

describe("translateEnergyName", () => {
  it("translates basic energy", () => {
    expect(translateEnergyName("基本炎エネルギー")).toEqual({
      nameEn: "Basic Fire Energy",
      source: "official",
    });
    expect(translateEnergyName("基本フェアリーエネルギー").nameEn).toBe("Basic Fairy Energy");
  });

  it("leaves special energy untranslated", () => {
    expect(translateEnergyName("ダブルターボエネルギー").nameEn).toBeNull();
  });
});

describe("translateCardName", () => {
  const dictionary = parseNameTsv("# comment\nナンジャモ\tIono\tofficial\nリザードンex\tCustom\tcommunity\n");

  it("uses the curated dictionary first", () => {
    expect(translateCardName({ nameJa: "ナンジャモ", category: "trainer", species: [], dictionary })).toEqual(
      {
        nameEn: "Iono",
        source: "official",
      },
    );
    expect(
      translateCardName({ nameJa: "リザードンex", category: "pokemon", species: [charizard], dictionary })
        .nameEn,
    ).toBe("Custom");
  });

  it("returns untranslated for unknown trainers", () => {
    expect(
      translateCardName({ nameJa: "知らないトレーナー", category: "trainer", species: [], dictionary })
        .source,
    ).toBe("untranslated");
  });
});

describe("parseNameTsv", () => {
  it("rejects malformed lines", () => {
    expect(() => parseNameTsv("only-one-column")).toThrow();
  });
});

describe("identifiers", () => {
  it("slugifies names for URLs", () => {
    expect(slugify("Pokémon Card 151")).toBe("pokemon-card-151");
    expect(slugify("Lt. Surge's Raichu")).toBe("lt-surges-raichu");
    expect(slugify("Nidoran♀")).toBe("nidoran-f");
    expect(slugify("PLANETA Mochizuki")).toBe("planeta-mochizuki");
  });

  it("extracts a sort number from card numbers", () => {
    expect(sortNumber("006")).toBe(6);
    expect(sortNumber("201")).toBe(201);
    expect(sortNumber("SV-P")).toBeNull();
  });
});

describe("mapRarity", () => {
  it("maps known rarities and merges spelling variants", () => {
    expect(mapRarity("Special illustration rare")).toMatchObject({
      code: "special-illustration-rare",
      nameEn: "Special Illustration Rare",
      effectProfile: "illustration-rare",
      known: true,
    });
    expect(mapRarity("Rare Holo")?.code).toBe("holo-rare");
    expect(mapRarity("Holo Rare")?.code).toBe("holo-rare");
  });

  it("treats missing rarity as unknown, not common", () => {
    expect(mapRarity("None")).toBeNull();
    expect(mapRarity("")).toBeNull();
    expect(mapRarity(undefined)).toBeNull();
  });

  it("keeps unknown rarities without an effect", () => {
    expect(mapRarity("Mystery Rare")).toMatchObject({
      code: "mystery-rare",
      effectProfile: "none",
      known: false,
    });
  });
});
