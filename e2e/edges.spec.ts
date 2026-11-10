import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";

// Background art inside a rounded panel must not show along the panel's edge on the text side.
// It did once: a covering layer and the art were both clipped to the rounded corner, and a bright
// hairline of art leaked between their curved edges. Here every banner's left corners and edge
// are compared with and without the art; they must look the same.

async function pixels(page: Page, box: { x: number; y: number; width: number; height: number }) {
  return sharp(await page.screenshot({ clip: box }))
    .raw()
    .toBuffer();
}

async function leftEdge(page: Page, banner: Locator) {
  const b = (await banner.boundingBox())!;
  const boxes = [
    { x: b.x - 2, y: b.y - 2, width: 40, height: 40 },
    { x: b.x - 2, y: b.y + b.height - 38, width: 40, height: 40 },
    { x: b.x - 2, y: b.y + 40, width: 6, height: b.height - 80 },
  ];
  return Promise.all(boxes.map((box) => pixels(page, box)));
}

for (const scheme of ["light", "dark"] as const) {
  test(`banner art never shows along the text side's edge (${scheme})`, async ({ page, isMobile }) => {
    test.skip(isMobile, "phones fade the art top to bottom and show a little of it everywhere");
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/themes");
    // The theme tiles (not the page top, whose art fades in from its corner and shows below the text).
    const banners = page.locator("main .grid section:has(> img)");
    const count = await banners.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      const banner = banners.nth(i);
      await banner.scrollIntoViewIfNeeded();
      await banner.locator(":scope > img:visible").evaluate((img: HTMLImageElement) => img.decode());
      const withArt = await leftEdge(page, banner);
      await banner
        .locator(":scope > img")
        .evaluate((img) => ((img as HTMLElement).style.visibility = "hidden"));
      const withoutArt = await leftEdge(page, banner);

      let worst = 0;
      withArt.forEach((buf, k) => {
        for (let j = 0; j < buf.length; j++) worst = Math.max(worst, Math.abs(buf[j] - withoutArt[k][j]));
      });
      // Up to a few levels of difference is invisible (paper grain and rounding).
      expect(worst, (await banner.getAttribute("aria-labelledby")) ?? undefined).toBeLessThanOrEqual(12);
    }
  });
}
