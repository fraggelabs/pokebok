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
  await expect(card).toHaveAttribute("data-lifted", "");
  await expect(page).toHaveURL("/");

  await link.tap();
  await expect(page).toHaveURL(href!);
});

test("on touch screens only one card is lifted at a time", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await page.goto("/");
  const cards = page.locator(".fan__card:not([data-edge])");
  // Wait for the cards to be dealt in, so each tap lands where the card ends up.
  await cards.evaluateAll((all) =>
    Promise.all(all.flatMap((card) => card.getAnimations()).map((a) => a.finished)),
  );
  const lifted = () =>
    cards.evaluateAll((all) => all.filter((card) => getComputedStyle(card).zIndex === "10").length);

  // Phones leave the last tapped card "hovered"; that alone mustn't lift it.
  await cards.nth(0).locator("a").tap();
  await cards.nth(0).hover();
  await cards.nth(2).locator("a").tap();
  await expect(cards.nth(2)).toHaveAttribute("data-lifted", "");
  await expect(cards.nth(0)).not.toHaveAttribute("data-lifted");
  await expect.poll(lifted).toBe(1);
  await expect(page).toHaveURL("/");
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

test("cards you might like: show all opens a grid of every pick and folds back", async ({ page }) => {
  const user = await createTestUser();
  try {
    await signIn(page, user, "/cards/sv03.5-199");
    await page.getByRole("button", { name: "Add to collection" }).click();
    await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
    await page.goto("/");
    const panel = page.locator("section[aria-labelledby='recommendations']");
    await expect(panel.getByRole("list", { name: "Recommended cards" })).toBeVisible({ timeout: 15_000 });
    const showAll = panel.getByRole("button", { name: /^Show all \d+$/ });
    test.skip(!(await showAll.isVisible()), "too few picks to expand");
    const total = Number((await showAll.textContent())!.replace(/\D/g, ""));
    await showAll.click();
    await expect(panel.getByRole("list", { name: "Recommended cards" })).toBeHidden();
    await expect(panel.locator('#recommended-cards a[href^="/cards/"]')).toHaveCount(total);
    await panel.getByRole("button", { name: "Show fewer" }).last().click();
    await expect(panel.getByRole("list", { name: "Recommended cards" })).toBeVisible();
    await expect(panel.getByRole("button", { name: /^Show all/ })).toBeInViewport();
  } finally {
    await deleteTestUser(user);
  }
});
