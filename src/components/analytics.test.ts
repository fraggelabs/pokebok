import { describe, expect, it } from "vitest";
import { stripQuery } from "./analytics";

describe("stripQuery", () => {
  it("sends only the page's path", () => {
    const event = { type: "pageview" as const, url: "https://www.pokebok.com/auth/reset?token=abc#top" };
    expect(stripQuery(event).url).toBe("https://www.pokebok.com/auth/reset");
    expect(stripQuery({ type: "pageview", url: "https://www.pokebok.com/search?q=pikachu" }).url).toBe(
      "https://www.pokebok.com/search",
    );
  });
});
