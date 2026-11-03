import { describe, expect, it } from "vitest";
import { isCatalogId, isSlug } from "./keys";

describe("catalog keys", () => {
  it.each(["sv03.5-199", "30th-B", "cel25cc-CC022", "swsh12-TG01", "base1-4"])("accepts the id %s", (id) => {
    expect(isCatalogId(id)).toBe(true);
  });

  it.each(["' or 1=1--", "a b", "../etc/passwd", "x".repeat(41), "", "<script>", "a;b", "a\u0000b"])(
    "rejects the id %j",
    (id) => {
      expect(isCatalogId(id)).toBe(false);
    },
  );

  it.each(["ken-sugimori", "5ban-graphics", "mitsuhiro-arita", "a--b"])("accepts the slug %s", (slug) => {
    expect(isSlug(slug)).toBe(true);
  });

  it.each(["Ken-Sugimori", "..%2F..%2Fetc", "a b", "a/b", "", "x".repeat(121)])(
    "rejects the slug %j",
    (slug) => {
      expect(isSlug(slug)).toBe(false);
    },
  );
});
