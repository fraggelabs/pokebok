import { describe, expect, it } from "vitest";
import { portraitCut } from "./frame";

const card = (rarity: string | null, profile: string, setId = "sv10", stage: string | null = "Stage1") => ({
  setId,
  stage,
  rarity,
  profile,
});

describe("portrait cut for whole-card foil", () => {
  it("leaves out the whole portrait where the ring isn't foil", () => {
    expect(portraitCut(card("illustration-rare", "illustration-rare"))).toBe("full");
    expect(portraitCut(card("shiny-rare", "shiny", "sv04.5"))).toBe("full");
  });

  it("leaves out only the disc where the ring is foil", () => {
    expect(portraitCut(card("double-rare", "holo-full"))).toBe("disc");
    expect(portraitCut(card("mega-attack-rare", "holo-full", "me02.5"))).toBe("disc");
    expect(portraitCut(card("ultra-rare", "full-art-texture", "me01"))).toBe("disc");
    expect(portraitCut(card("special-illustration-rare", "illustration-rare"))).toBe("disc");
    expect(portraitCut(card("shiny-ultra-rare", "shiny", "sv04.5"))).toBe("disc");
  });

  it("keeps the foil on gold cards", () => {
    expect(portraitCut(card("hyper-rare", "gold"))).toBeNull();
    expect(portraitCut(card("mega-hyper-rare", "gold", "me01"))).toBeNull();
  });

  it("keeps the foil on eras that couldn't be checked", () => {
    expect(portraitCut(card("shiny-rare", "shiny", "swsh4.5sv"))).toBeNull();
    expect(portraitCut(card("ultra-rare", "full-art-texture", "det1"))).toBeNull();
    expect(portraitCut(card("secret-rare", "rainbow", "sm10"))).toBeNull();
  });

  it("does nothing for classic and reverse holo, which cut out the portrait themselves", () => {
    expect(portraitCut(card("rare", "holo-classic"))).toBeNull();
    expect(portraitCut(card("illustration-rare", "reverse-holo"))).toBeNull();
  });

  it("does nothing for cards without a portrait or a known rarity", () => {
    expect(portraitCut(card("illustration-rare", "illustration-rare", "sv10", "Basic"))).toBeNull();
    expect(portraitCut(card(null, "illustration-rare"))).toBeNull();
  });
});
