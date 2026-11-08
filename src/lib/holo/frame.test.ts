import { describe, expect, it } from "vitest";
import { cardFrame, foilZone, portraitCut } from "./frame";

const card = (rarity: string | null, profile: string, setId = "sv10", stage: string | null = "Stage1") => ({
  setId,
  stage,
  rarity,
  profile,
});

describe("artwork window", () => {
  it("is lower on modern trainers than on Pokémon", () => {
    expect(cardFrame("cel25", "trainer")).toBe("modern-trainer");
    expect(cardFrame("swsh12.5", "trainer")).toBe("modern-trainer");
    expect(cardFrame("sv01", "trainer")).toBe("modern-trainer");
    expect(cardFrame("me03", "trainer")).toBe("modern-trainer");
    expect(cardFrame("cel25", "pokemon")).toBe("modern");
  });

  it("is taller and lower on Sun & Moon trainers", () => {
    expect(cardFrame("sm3", "trainer")).toBe("sm-trainer");
    expect(cardFrame("sm115", "trainer")).toBe("sm-trainer");
    expect(cardFrame("sm3", "pokemon")).toBe("sm");
  });

  it("leaves other eras and the Classic Collection reprints alone", () => {
    expect(cardFrame("base1", "trainer")).toBe("wotc");
    expect(cardFrame("cel25cc", "trainer")).toBe("modern");
  });
});

describe("foil zone", () => {
  it("applies to Illustration Rare and Shiny Rare on the checked eras", () => {
    expect(foilZone(card("illustration-rare", "illustration-rare", "me03", "Basic"))).toBe("illustration");
    expect(foilZone(card("shiny-rare", "shiny", "sv04.5"))).toBe("shiny");
  });

  it("leaves other rarities and older eras alone", () => {
    expect(foilZone(card("special-illustration-rare", "illustration-rare"))).toBeNull();
    expect(foilZone(card("shiny-ultra-rare", "shiny", "sv04.5"))).toBeNull();
    expect(foilZone(card("shiny-rare", "shiny", "swsh4.5sv"))).toBeNull();
  });

  it("follows a finish chosen by hand or the reverse holo switch", () => {
    expect(foilZone(card("illustration-rare", "gold"))).toBeNull();
    expect(foilZone(card("illustration-rare", "reverse-holo"))).toBeNull();
  });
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
