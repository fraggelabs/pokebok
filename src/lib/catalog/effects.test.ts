import { describe, expect, it } from "vitest";
import {
  EFFECT_LABELS,
  EFFECT_PROFILES,
  goldSecretStart,
  hasReverseVariant,
  isEffectProfile,
  resolveEffectProfile,
} from "./effects";

const base = { id: "test-001", localId: "001", officialCount: 165, variants: null, goldFrom: null };
const holo = { holo: true, normal: false, reverse: false };
const plain = { holo: false, normal: true, reverse: true };

describe("resolveEffectProfile", () => {
  it("uses the rarity's default finish", () => {
    expect(resolveEffectProfile({ ...base, rarityCode: "common", variants: plain })).toBe("none");
    expect(resolveEffectProfile({ ...base, rarityCode: "double-rare" })).toBe("holo-full");
    expect(resolveEffectProfile({ ...base, rarityCode: "special-illustration-rare" })).toBe(
      "illustration-rare",
    );
    expect(resolveEffectProfile({ ...base, rarityCode: "hyper-rare" })).toBe("gold");
    expect(resolveEffectProfile({ ...base, rarityCode: "holo-rare-vmax" })).toBe("holo-full");
  });

  it("splits secret rares into rainbow and gold by the set's gold run", () => {
    // Silver Tempest: rainbow 196–210, gold from 211 (Lugia VSTAR) on.
    const secret = { ...base, officialCount: 195, rarityCode: "secret-rare", goldFrom: 211 };
    expect(resolveEffectProfile({ ...secret, localId: "205" })).toBe("rainbow");
    expect(resolveEffectProfile({ ...secret, localId: "211" })).toBe("gold");
    expect(resolveEffectProfile({ ...secret, localId: "211", goldFrom: null })).toBe("rainbow");
  });

  it("lets plain rares and unrated cards follow the holo flag", () => {
    expect(resolveEffectProfile({ ...base, rarityCode: "rare", variants: holo })).toBe("holo-classic");
    expect(resolveEffectProfile({ ...base, rarityCode: "rare", variants: plain })).toBe("none");
    expect(resolveEffectProfile({ ...base, rarityCode: null, variants: holo })).toBe("holo-classic");
    expect(resolveEffectProfile({ ...base, rarityCode: null, variants: null })).toBe("none");
  });

  it("foils the whole card on full arts that TCGdex calls plain Holo Rare", () => {
    const card = { ...base, localId: "5", officialCount: 25, rarityCode: "holo-rare", variants: holo };
    expect(resolveEffectProfile({ ...card, id: "cel25-5" })).toBe("holo-full");
    expect(resolveEffectProfile({ ...card, id: "cel25-11", localId: "11" })).toBe("holo-classic");
  });

  it("gives gallery cards full-art finishes, whatever their rarity is called elsewhere", () => {
    const card = { ...base, localId: "TG01", officialCount: 30, variants: holo };
    const finish = (id: string, rarityCode: string) => resolveEffectProfile({ ...card, id, rarityCode });
    expect(finish("swsh10tg-TG01", "rare")).toBe("holo-full");
    expect(finish("swsh12tg-TG01", "holo-rare")).toBe("holo-full");
    expect(finish("swsh10tg-TG13", "ultra-rare")).toBe("full-art-texture");
    expect(finish("swsh12tg-TG23", "full-art-trainer")).toBe("full-art-texture");
    expect(finish("swsh10tg-TG29", "secret-rare")).toBe("gold");
    expect(finish("swsh12.5gg-GG70", "secret-rare")).toBe("gold");
    // The main sets keep the ordinary rules.
    expect(finish("swsh10-001", "rare")).toBe("holo-classic");
    expect(finish("swsh10-200", "secret-rare")).toBe("rainbow");
  });

  it("knows Celebrations Mew is gold, though its set has no gold run", () => {
    const card = { ...base, localId: "25", officialCount: 25, rarityCode: "secret-rare", variants: holo };
    expect(resolveEffectProfile({ ...card, id: "cel25-25" })).toBe("gold");
  });

  it("treats unrated holo cards numbered past the set size as textured full arts", () => {
    const card = { ...base, officialCount: 60, rarityCode: null, variants: holo };
    expect(resolveEffectProfile({ ...card, localId: "065" })).toBe("full-art-texture");
    expect(resolveEffectProfile({ ...card, localId: "030" })).toBe("holo-classic");
  });
});

describe("goldSecretStart", () => {
  const secret = (localId: string, name: string, category: string, trainerType: string | null = null) => ({
    name,
    rarityCode: "secret-rare",
    category,
    trainerType,
    localId,
  });

  it("starts at the first gold item, tool or energy", () => {
    expect(
      goldSecretStart([
        secret("260", "Naganadel & Guzzlord GX", "pokemon"),
        secret("255", "Lillie's Full Force", "trainer", "Supporter"),
        secret("271", "Draw Energy", "energy"),
        secret("265", "Great Catcher", "trainer", "Item"),
        {
          name: "Ultra Ball",
          rarityCode: "ultra-rare",
          category: "trainer",
          trainerType: "Item",
          localId: "190",
        },
      ]),
    ).toBe(265);
  });

  it("starts at a gold reprint of a Pokémon that already had a rainbow card", () => {
    expect(
      goldSecretStart([
        secret("196", "Serperior VSTAR", "pokemon"),
        secret("202", "Lugia VSTAR", "pokemon"),
        secret("205", "Furisode Girl", "trainer", "Supporter"),
        secret("211", "Lugia VSTAR", "pokemon"),
        secret("212", "Energy Switch", "trainer", "Item"),
      ]),
    ).toBe(211);
  });

  it("ignores alternate-art and rainbow pairs before the rainbow Supporters", () => {
    // Evolving Skies: alternate-art and rainbow VMAX share names, Supporters follow, then gold items.
    expect(
      goldSecretStart([
        secret("214", "Umbreon VMAX", "pokemon"),
        secret("215", "Umbreon VMAX", "pokemon"),
        secret("221", "Aroma Lady", "trainer", "Supporter"),
        secret("229", "Boost Shake", "trainer", "Item"),
      ]),
    ).toBe(229);
  });

  it("is null when every secret rare is a rainbow card", () => {
    expect(
      goldSecretStart([
        secret("196", "Serperior VSTAR", "pokemon"),
        secret("205", "Furisode Girl", "trainer", "Supporter"),
      ]),
    ).toBeNull();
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
