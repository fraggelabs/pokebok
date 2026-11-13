import { describe, expect, it } from "vitest";
import { setLogoIsShared, setLogoSrc } from "./set-logos";

const noLogo = (id: string) => ({ id, logoUrl: null });

describe("setLogoSrc", () => {
  it("uses the logo from TCGdex's data first", () => {
    const logoUrl = "https://assets.tcgdex.net/en/sv/sv06/logo";
    expect(setLogoSrc({ id: "sv06", logoUrl })).toBe(`${logoUrl}.webp`);
    expect(setLogoSrc({ id: "xy3", logoUrl })).toBe(`${logoUrl}.webp`);
  });

  it("uses a PNG where TCGdex has no WebP", () => {
    expect(setLogoSrc(noLogo("xy3"))).toBe("https://assets.tcgdex.net/en/xy/xy3/logo.png");
    expect(setLogoSrc(noLogo("hgss3"))).toBe("https://assets.tcgdex.net/en/hgss/hgss3/logo.png");
    expect(setLogoSrc(noLogo("basep"))).toBe("https://assets.tcgdex.net/en/base/basep/logo.png");
  });

  it("borrows the main set's logo for subsets", () => {
    expect(setLogoSrc(noLogo("swsh9tg"))).toBe("https://assets.tcgdex.net/en/swsh/swsh9/logo.webp");
    expect(setLogoSrc(noLogo("swsh12.5gg"))).toBe("https://assets.tcgdex.net/en/swsh/swsh12.5/logo.webp");
    expect(setLogoSrc(noLogo("sma"))).toBe("https://assets.tcgdex.net/en/sm/sm115/logo.webp");
  });

  it("uses our own copies where TCGdex has nothing", () => {
    expect(setLogoSrc(noLogo("sv05"))).toBe("/brand/sets/sv05.webp");
    expect(setLogoSrc(noLogo("svp"))).toBe("/brand/sets/svp.webp");
    expect(setLogoSrc(noLogo("me06"))).toBe("/brand/sets/me06.webp");
  });

  it("lets a logo from TCGdex win over our copy", () => {
    expect(setLogoSrc({ id: "me06", logoUrl: "https://assets.tcgdex.net/en/me/me06/logo" })).toBe(
      "https://assets.tcgdex.net/en/me/me06/logo.webp",
    );
  });

  it("gives nothing for other sets without a logo", () => {
    expect(setLogoSrc(noLogo("jumbo"))).toBeNull();
    expect(setLogoSrc(noLogo("toString"))).toBeNull();
  });
});

describe("setLogoIsShared", () => {
  it("is true for promo stars and borrowed logos", () => {
    for (const id of ["basep", "svp", "pop3", "swsh9tg", "swsh12.5gg", "sma"]) {
      expect(setLogoIsShared(id), id).toBe(true);
    }
  });

  it("is false for sets with a logo of their own", () => {
    for (const id of ["xy3", "hgss3", "sv05", "sv06", "toString"]) {
      expect(setLogoIsShared(id), id).toBe(false);
    }
  });
});
