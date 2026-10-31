import { describe, expect, it } from "vitest";
import { normalizeSearchText, prepareQuery } from "./search";

describe("normalizeSearchText", () => {
  it("treats hiragana, katakana and half-width katakana alike", () => {
    const expected = normalizeSearchText("リザードン");
    expect(normalizeSearchText("りざーどん")).toBe(expected);
    expect(normalizeSearchText("ﾘｻﾞｰﾄﾞﾝ")).toBe(expected);
  });

  it("keeps Japanese voicing marks", () => {
    expect(normalizeSearchText("ザ")).not.toBe(normalizeSearchText("サ"));
  });

  it("ignores case and Latin accents", () => {
    expect(normalizeSearchText("Pokémon Card 151")).toBe("pokemon card 151");
    expect(normalizeSearchText("POKEMON")).toBe("pokemon");
  });

  it("normalizes full-width letters and whitespace", () => {
    expect(normalizeSearchText("ＳＶ２ａ　 ００６")).toBe("sv2a 006");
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
