import { expect, test } from "@playwright/test";

test("the hand of cards links to card pages", async ({ page }) => {
  await page.goto("/");
  const hand = page.locator("ul.fan");
  await expect(hand.locator('a[href^="/cards/"]')).toHaveCount(5);
  const href = await hand.locator('a[href^="/cards/"]').nth(1).getAttribute("href");
  await page.goto(href!);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
