import { expect, type Page } from "@playwright/test";

/**
 * Waits until the page has settled before measuring it (accessibility, console errors). Normally
 * that is "network idle". Pages with the CAPTCHA widget never go idle (the widget keeps talking to
 * Cloudflare), so there it waits for every widget to have produced its token instead.
 */
export async function settled(page: Page) {
  await page.waitForLoadState("load");
  const widgets = await page.locator("[data-captcha]").count();
  if (!widgets) {
    await page.waitForLoadState("networkidle");
    return;
  }
  await expect
    .poll(
      () =>
        page
          .locator('input[name="captcha_token"]')
          .evaluateAll((inputs) => inputs.filter((i) => (i as HTMLInputElement).value).length),
      { timeout: 20_000 },
    )
    .toBeGreaterThanOrEqual(widgets);
}
