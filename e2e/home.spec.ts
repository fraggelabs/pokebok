import { expect, test } from "@playwright/test";

test("the hand of cards links to card pages", async ({ page }) => {
  await page.goto("/");
  const hand = page.locator("ul.fan");
  await expect(hand.locator('a[href^="/cards/"]')).toHaveCount(5);
  const href = await hand.locator('a[href^="/cards/"]').nth(1).getAttribute("href");
  await page.goto(href!);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("on touch screens the first tap lifts a card and the second opens it", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await page.goto("/");
  const card = page.locator(".fan__card:not([data-edge])").nth(1);
  const link = card.locator("a");
  const href = await link.getAttribute("href");

  await link.tap();
  await expect(card).toHaveAttribute("data-active", "");
  await expect(page).toHaveURL("/");

  await link.tap();
  await expect(page).toHaveURL(href!);
});
