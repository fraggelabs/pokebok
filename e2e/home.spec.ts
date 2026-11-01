import { createTestUser, deleteTestUser, signIn } from "./helpers/test-user";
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

// The page must not jump when "Cards you might like" fills in: the panel keeps its height from
// the first paint (placeholders) to the end (an invitation, or the picks).
async function recommendationsStayPut(page: import("@playwright/test").Page) {
  const panel = page.locator("section[aria-labelledby='recommendations']");
  await expect(panel).toBeVisible();
  const before = (await panel.boundingBox())!;
  const after = async () => (await panel.boundingBox())!;
  return { before, after };
}

test("cards you might like: visitors are invited to sign up, and nothing moves", async ({ page }) => {
  await page.goto("/");
  const { before, after } = await recommendationsStayPut(page);
  const invite = page.getByRole("link", { name: "Create an account" });
  await expect(invite).toBeVisible();
  expect((await after()).height).toBe(before.height);
  await invite.click();
  await expect(page).toHaveURL("/auth/sign-up");
});

test("cards you might like: picks replace the placeholders without moving the page", async ({ page }) => {
  const user = await createTestUser();
  try {
    await signIn(page, user, "/cards/sv03.5-199");
    await page.getByRole("button", { name: "Add to collection" }).click();
    await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
    await page.goto("/");
    const { before, after } = await recommendationsStayPut(page);
    await expect(page.getByRole("list", { name: "Recommended cards" })).toBeVisible({ timeout: 15_000 });
    expect((await after()).height).toBe(before.height);
  } finally {
    await deleteTestUser(user);
  }
});
