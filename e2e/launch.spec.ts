import { expect, test } from "@playwright/test";
import { settled } from "./helpers/settled";

// Launch basics: security headers, a CSP that blocks nothing the site needs, crawler files.

test("pages send security headers", async ({ request }) => {
  const response = await request.get("/cards/sv03.5-199");
  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toContain("https://assets.tcgdex.net");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("the content security policy blocks nothing on the main pages", async ({ page }) => {
  // Five image-heavy pages, each waited on until the network is idle; the image CDN is slow under
  // the parallel test load, which is not what this test is about.
  test.setTimeout(90_000);
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Refused to/i.test(message.text())) violations.push(message.text());
  });
  for (const path of ["/", "/cards/sv03.5-199", "/sets/sv03.5", "/auth/sign-in", "/search?q=eevee"]) {
    await page.goto(path);
    await settled(page);
  }
  // A blocked card image would be reported here too ("Refused to load the image"). Whether TCGdex
  // itself serves the image is not asserted: its CDN throttles the parallel test runs.
  expect(violations).toEqual([]);
});

test("robots.txt and the sitemap list public pages only", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /collection");
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain("User-Agent: SERankingBacklinksBot");
  expect(robots).toContain("User-Agent: meta-webindexer");
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/cards/sv03.5-199</loc>");
  expect(sitemap).toContain("/sets/sv03.5</loc>");
  expect(sitemap).toContain("/illustrators/miki-kudo</loc>");
  expect(sitemap).not.toContain("/collection");
  expect(sitemap).not.toContain("/cards/tk-xy-n-"); // a Trainer Kit without images
  expect(sitemap).not.toContain("/cards/A1-"); // TCG Pocket is not imported
});

test("card pages share the card image", async ({ page }) => {
  await page.goto("/cards/sv03.5-199");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    "https://assets.tcgdex.net/en/sv/sv03.5/199/high.png",
  );
});

test("keyboard users can skip to the content", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard");
  await page.goto("/sets");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});
