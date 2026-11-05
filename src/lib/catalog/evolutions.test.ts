import { describe, expect, it } from "vitest";
import { evolutionDirections } from "./evolutions";

describe("evolutionDirections", () => {
  it.each([
    ["Basic", "Bulbasaur", { from: false, into: true }],
    ["Stage1", "Ivysaur", { from: true, into: true }],
    ["Stage2", "Venusaur", { from: true, into: false }],
    // Evolved ex cards still come from the stage before; they go no further.
    ["Stage1", "Wigglytuff ex", { from: true, into: false }],
    ["Stage2", "Charizard ex", { from: true, into: false }],
  ])("%s %s", (stage, nameEn, expected) => {
    expect(evolutionDirections({ stage, nameEn })).toEqual(expected);
  });

  it.each([
    ["Basic", "Keldeo V"],
    ["Basic", "Charizard V"],
    ["VMAX", "Charizard VMAX"],
    ["Basic", "Pikachu ex"],
    ["Basic", "Mewtwo EX"],
    ["Basic", "Tapu Koko GX"],
    ["Basic", "Radiant Charizard"],
    ["Basic", "Shining Magikarp"],
    [null, "Charmander"],
  ])("%s %s has no stages to link", (stage, nameEn) => {
    expect(evolutionDirections({ stage, nameEn })).toEqual({ from: false, into: false });
  });
});
