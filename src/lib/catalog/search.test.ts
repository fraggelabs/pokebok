import { describe, expect, it } from "vitest";
import { normalizeSearchText, prepareQuery } from "./search";

describe("normalizeSearchText", () => {
  it("ignores case and accents", () => {
    expect(normalizeSearchText("Pokémon Card 151")).toBe("pokemon card 151");
    expect(normalizeSearchText("POKEMON")).toBe("pokemon");
    expect(normalizeSearchText("Flabébé")).toBe("flabebe");
  });

  it("normalizes full-width letters and whitespace", () => {
    expect(normalizeSearchText("ＭＥＷ　 １９９")).toBe("mew 199");
  });
});

describe("prepareQuery", () => {
  it("returns null for empty input", () => {
    expect(prepareQuery(undefined)).toBeNull();
    expect(prepareQuery("   ")).toBeNull();
  });

  it("uses the first value of repeated params and caps the length", () => {
    expect(prepareQuery(["Pikachu", "Eevee"])).toBe("pikachu");
    expect(prepareQuery("a".repeat(500))).toHaveLength(100);
  });
});
