import { expect, test } from "@playwright/test";

const highlights = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Highlights" });
const visibleSlide = (page: import("@playwright/test").Page) =>
  highlights(page).locator('[aria-roledescription="slide"]:not([aria-hidden="true"])');

test("the hand of cards links to card pages", async ({ page }) => {
  await page.goto("/");
  const hand = page.locator("ul.fan");
  await expect(hand.locator('a[href^="/cards/"]').first()).toBeAttached();
  const href = await hand.locator('a[href^="/cards/"]').nth(1).getAttribute("href");
  await page.goto(href!);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("highlights move with the buttons and can be paused", async ({ page }) => {
  await page.goto("/");
  await expect(visibleSlide(page)).toHaveAttribute("aria-label", /^1 of \d+/);
  await highlights(page).getByRole("button", { name: "Next highlight" }).click();
  await expect(visibleSlide(page)).toHaveAttribute("aria-label", /^2 of \d+/);
  await highlights(page).getByRole("button", { name: "Previous highlight" }).click();
  await expect(visibleSlide(page)).toHaveAttribute("aria-label", /^1 of \d+/);

  const pause = highlights(page).getByRole("button", { name: "Pause highlights" });
  await pause.click();
  await expect(highlights(page).getByRole("button", { name: "Play highlights" })).toBeVisible();
});

test("highlights do not move on their own for reduced-motion users", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/");
  await expect(visibleSlide(page)).toHaveAttribute("aria-label", /^1 of \d+/);
  await expect(highlights(page).getByRole("button", { name: "Pause highlights" })).toBeHidden();
  await page.clock.runFor(20_000);
  await expect(visibleSlide(page)).toHaveAttribute("aria-label", /^1 of \d+/);
});

test("highlights advance on their own otherwise", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await expect(visibleSlide(page)).toHaveAttribute("aria-label", /^1 of \d+/);
  await page.mouse.move(0, 0); // the pointer must not rest on the carousel
  await page.clock.runFor(8_000);
  await expect(visibleSlide(page)).toHaveAttribute("aria-label", /^2 of \d+/);
});

test("a search example runs that search", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Charizard", exact: true }).click();
  await expect(page).toHaveURL(/\?q=Charizard/);
  const results = page.getByRole("region", { name: "Search results" });
  await expect(results.getByRole("link", { name: /Charizard/ }).first()).toBeVisible();
});
