import { describe, expect, it } from "vitest";
import { EFFECT_RANGES, effectForRange } from "./effect-ranges";
import {
  EFFECT_LABELS,
  EFFECT_PROFILES,
  hasReverseVariant,
  isEffectProfile,
  resolveEffectProfile,
} from "./effects";

const base = { setId: "SV2a", seriesId: "SV", localId: "001", officialCount: 165, variants: null };
const holo = { holo: true, normal: false, reverse: false };
const plain = { holo: false, normal: true, reverse: true };

describe("resolveEffectProfile", () => {
  it("uses the rarity's default finish", () => {
    expect(resolveEffectProfile({ ...base, rarityCode: "common", variants: plain })).toBe("none");
    expect(resolveEffectProfile({ ...base, rarityCode: "double-rare" })).toBe("holo-full");
    expect(resolveEffectProfile({ ...base, rarityCode: "special-illustration-rare" })).toBe(
      "illustration-rare",
    );
    expect(resolveEffectProfile({ ...base, rarityCode: "mega-hyper-rare" })).toBe("gold");
  });

  it("applies per-series rules where TCGdex names differ from the Japanese finish", () => {
    const urArceus = { ...base, setId: "S12a", seriesId: "S", localId: "262", rarityCode: "secret-rare" };
    expect(resolveEffectProfile(urArceus)).toBe("gold");
    expect(resolveEffectProfile({ ...urArceus, seriesId: "SM" })).toBe("rainbow");
  });

  it("lets Japanese R cards and unrated cards follow the holo flag", () => {
    expect(resolveEffectProfile({ ...base, rarityCode: "rare", variants: holo })).toBe("holo-classic");
    expect(resolveEffectProfile({ ...base, rarityCode: "rare", variants: plain })).toBe("none");
    expect(resolveEffectProfile({ ...base, rarityCode: null, variants: holo })).toBe("holo-classic");
    expect(resolveEffectProfile({ ...base, rarityCode: null, variants: null })).toBe("none");
  });

  it("uses curated ranges for unrated secret cards", () => {
    const card = { ...base, setId: "SV1S", officialCount: 78, rarityCode: null, variants: holo };
    expect(resolveEffectProfile({ ...card, localId: "085" })).toBe("illustration-rare");
    expect(resolveEffectProfile({ ...card, localId: "095" })).toBe("full-art-texture");
    expect(resolveEffectProfile({ ...card, localId: "107" })).toBe("gold");
    expect(resolveEffectProfile({ ...card, setId: "SV4a", officialCount: 190, localId: "250" })).toBe(
      "shiny",
    );
  });

  it("falls back to a textured full art for other secret cards", () => {
    const card = { ...base, setId: "XY1", officialCount: 60, rarityCode: null, variants: holo };
    expect(resolveEffectProfile({ ...card, localId: "065" })).toBe("full-art-texture");
    expect(resolveEffectProfile({ ...card, localId: "030" })).toBe("holo-classic");
  });
});

describe("effect ranges", () => {
  it("are ordered, non-overlapping and use known profiles", () => {
    for (const [setId, ranges] of Object.entries(EFFECT_RANGES)) {
      let last = 0;
      for (const [from, to, profile] of ranges) {
        expect(from, setId).toBeGreaterThan(last);
        expect(to, setId).toBeGreaterThanOrEqual(from);
        expect(isEffectProfile(profile)).toBe(true);
        last = to;
      }
    }
    expect(effectForRange("SV3", "141")).toBe("gold");
    expect(effectForRange("SV3", "142")).toBeNull();
    expect(effectForRange("SV3", "TG01")).toBeNull();
  });
});

describe("effect helpers", () => {
  it("labels every profile and detects reverse prints", () => {
    for (const profile of EFFECT_PROFILES) expect(EFFECT_LABELS[profile]).toBeTruthy();
    expect(isEffectProfile("gold")).toBe(true);
    expect(isEffectProfile("glitter")).toBe(false);
    expect(hasReverseVariant(plain)).toBe(true);
    expect(hasReverseVariant(null)).toBe(false);
  });
});
