import { describe, expect, it, vi } from "vitest";
import { fetchTcgdexImage, isImagePath } from "./image-proxy";

const image = () =>
  new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "content-type": "image/webp" } });
const status = (code: number) =>
  new Response("busy", { status: code, headers: { "content-type": "text/html" } });
const noSleep = () => Promise.resolve();
const card = ["en", "me", "me06", "073", "low.webp"];

describe("isImagePath", () => {
  it("accepts TCGdex card images and set logos", () => {
    expect(isImagePath(card)).toBe(true);
    expect(isImagePath(["en", "swsh", "swsh10", "TG01", "high.png"])).toBe(true);
    expect(isImagePath(["en", "sv", "sv03.5", "199", "high.webp"])).toBe(true);
    expect(isImagePath(["en", "me", "me05", "logo.webp"])).toBe(true);
  });

  it("refuses anything else", () => {
    expect(isImagePath(["en", "..", "secret.webp"])).toBe(false);
    expect(isImagePath(["en", "me", "me06", "073", "low.html"])).toBe(false);
    expect(isImagePath(["v2", "en", "cards"])).toBe(false);
    expect(isImagePath([])).toBe(false);
  });
});

describe("fetchTcgdexImage", () => {
  it("passes a real image on for the CDN to keep", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(image());
    const res = await fetchTcgdexImage(card, fetchImpl, noSleep);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(res.headers.get("vercel-cdn-cache-control")).toContain("max-age=2592000");
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://assets.tcgdex.net/en/me/me06/073/low.webp",
      expect.anything(),
    );
  });

  it("tries again after a 503 and never lets the CDN keep an error", async () => {
    const retried = vi.fn().mockResolvedValueOnce(status(503)).mockResolvedValueOnce(image());
    expect((await fetchTcgdexImage(card, retried, noSleep)).status).toBe(200);
    expect(retried).toHaveBeenCalledTimes(2);

    const busy = vi.fn().mockImplementation(() => Promise.resolve(status(503)));
    const res = await fetchTcgdexImage(card, busy, noSleep);
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("vercel-cdn-cache-control")).toBeNull();
    expect(busy).toHaveBeenCalledTimes(3);
  });

  it("answers 404 without retrying when TCGdex has no such image, and for foreign paths", async () => {
    const missing = vi.fn().mockResolvedValue(status(404));
    const res = await fetchTcgdexImage(card, missing, noSleep);
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(missing).toHaveBeenCalledTimes(1);

    const never = vi.fn();
    expect((await fetchTcgdexImage(["..", "etc"], never, noSleep)).status).toBe(404);
    expect(never).not.toHaveBeenCalled();
  });

  it("treats a non-image answer and a network failure as passing failures", async () => {
    const html = vi.fn().mockImplementation(() => Promise.resolve(status(200)));
    expect((await fetchTcgdexImage(card, html, noSleep)).status).toBe(503);
    const down = vi.fn().mockRejectedValue(new Error("network"));
    expect((await fetchTcgdexImage(card, down, noSleep)).status).toBe(503);
  });
});
