import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { referrerOriginScript, stripQuery } from "./analytics";

describe("stripQuery", () => {
  it("sends only the page's path", () => {
    const event = {
      type: "pageview" as const,
      url: "https://www.pokebok.com/auth/sign-in?next=/account#top",
    };
    expect(stripQuery(event).url).toBe("https://www.pokebok.com/auth/sign-in");
    expect(stripQuery({ type: "pageview", url: "https://www.pokebok.com/search?q=pikachu" }).url).toBe(
      "https://www.pokebok.com/search",
    );
  });
});

describe("referrerOriginScript", () => {
  const run = (referrer: string) => {
    const document = { referrer };
    runInNewContext(referrerOriginScript, { document, URL });
    return document.referrer;
  };

  it("cuts the referring page down to its origin", () => {
    expect(run("https://mail.example.com/inbox?user=someone@example.com#msg")).toBe(
      "https://mail.example.com/",
    );
    expect(run("https://www.reddit.com/r/PokemonTCG/comments/abc")).toBe("https://www.reddit.com/");
  });

  it("leaves an origin alone, and an empty or broken referrer as it is", () => {
    expect(run("https://www.google.com/")).toBe("https://www.google.com/");
    expect(run("")).toBe("");
    expect(run("not a url")).toBe("not a url");
  });
});
