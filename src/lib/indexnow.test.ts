import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { INDEXNOW_KEY, submitToIndexNow } from "./indexnow";

const BASE = "https://www.pokebok.com";

function fakeFetch(status = 200) {
  return vi.fn<typeof fetch>(async () => new Response(null, { status }));
}

describe("submitToIndexNow", () => {
  it("only submits from production", async () => {
    const send = fakeFetch();
    for (const environment of ["preview", "development", undefined]) {
      const result = await submitToIndexNow([`${BASE}/cards/x`], { fetch: send, environment, base: BASE });
      expect(result).toEqual({ submitted: 0, skipped: "not production" });
    }
    expect(send).not.toHaveBeenCalled();
  });

  it("sends the host, key, key file and URLs", async () => {
    const send = fakeFetch(202);
    const urls = [`${BASE}/sets/sv03.5`, `${BASE}/cards/sv03.5-025`];
    const result = await submitToIndexNow(urls, { fetch: send, environment: "production", base: BASE });
    expect(result).toEqual({ submitted: 2 });
    const [endpoint, init] = send.mock.calls[0];
    expect(endpoint).toBe("https://api.indexnow.org/indexnow");
    expect(JSON.parse(String(init?.body))).toEqual({
      host: "www.pokebok.com",
      key: INDEXNOW_KEY,
      keyLocation: `${BASE}/${INDEXNOW_KEY}.txt`,
      urlList: urls,
    });
  });

  it("splits more than 10,000 URLs over several requests", async () => {
    const send = fakeFetch();
    const urls = Array.from({ length: 10_001 }, (_, i) => `${BASE}/cards/c${i}`);
    expect(await submitToIndexNow(urls, { fetch: send, environment: "production", base: BASE })).toEqual({
      submitted: 10_001,
    });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("reports a refusal or a network error instead of throwing", async () => {
    const refused = await submitToIndexNow([`${BASE}/`], {
      fetch: fakeFetch(403),
      environment: "production",
      base: BASE,
    });
    expect(refused).toEqual({ submitted: 0, failed: "HTTP 403" });
    const offline = await submitToIndexNow([`${BASE}/`], {
      fetch: vi.fn(async () => {
        throw new Error("offline");
      }),
      environment: "production",
      base: BASE,
    });
    expect(offline.failed).toContain("offline");
  });

  it("sends nothing for an empty list", async () => {
    const send = fakeFetch();
    expect(await submitToIndexNow([], { fetch: send, environment: "production", base: BASE })).toEqual({
      submitted: 0,
    });
    expect(send).not.toHaveBeenCalled();
  });
});

describe("key file", () => {
  it("is served from public/ and holds exactly the key", () => {
    expect(readFileSync(`public/${INDEXNOW_KEY}.txt`, "utf8")).toBe(INDEXNOW_KEY);
  });
});
