import { describe, expect, it } from "vitest";
import { findSpeciesInName, slugify, sortNumber, type Species } from "./names";
import { mapRarity } from "./rarity";

const charizard: Species = { dexId: 6, nameEn: "Charizard" };
const pikachu: Species = { dexId: 25, nameEn: "Pikachu" };
const mime: Species = { dexId: 122, nameEn: "Mr. Mime" };
const mimeJr: Species = { dexId: 439, nameEn: "Mime Jr." };
const mew: Species = { dexId: 151, nameEn: "Mew" };
const mewtwo: Species = { dexId: 150, nameEn: "Mewtwo" };
const zekrom: Species = { dexId: 644, nameEn: "Zekrom" };

describe("findSpeciesInName", () => {
  const all = [mew, mewtwo, charizard, pikachu, zekrom, mime, mimeJr];

  it("matches whole species names only", () => {
    expect(findSpeciesInName("Mewtwo ex", all)).toEqual([mewtwo]);
    expect(findSpeciesInName("Mew ex", all)).toEqual([mew]);
    expect(findSpeciesInName("Mime Jr.", all)).toEqual([mimeJr]);
  });

  it("finds species after prefixes and possessives", () => {
    expect(findSpeciesInName("Dark Charizard", all)).toEqual([charizard]);
    expect(findSpeciesInName("Team Rocket's Mewtwo ex", all)).toEqual([mewtwo]);
    expect(findSpeciesInName("Charizard-GX", all)).toEqual([charizard]);
  });

  it("finds every species in TAG TEAM names, in order", () => {
    expect(findSpeciesInName("Pikachu & Zekrom-GX", all)).toEqual([pikachu, zekrom]);
  });

  it("finds nothing in trainer names", () => {
    expect(findSpeciesInName("Ultra Ball", all)).toEqual([]);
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
    expect(sortNumber("TG05")).toBe(5);
    expect(sortNumber("SWSH")).toBeNull();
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

  it("knows the English-only rarities", () => {
    expect(mapRarity("Holo Rare VMAX")).toMatchObject({ code: "holo-rare-vmax", effectProfile: "holo-full" });
    expect(mapRarity("Rare PRIME")).toMatchObject({ code: "rare-prime", known: true });
    expect(mapRarity("Shiny rare V")).toMatchObject({ effectProfile: "shiny" });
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
