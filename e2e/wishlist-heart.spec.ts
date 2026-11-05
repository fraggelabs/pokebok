import { expect, test } from "@playwright/test";
import { createTestUser, deleteTestUser, signIn } from "./helpers/test-user";

test("the arrows on a card's page go through its set in order", async ({ page }) => {
  await page.goto("/cards/sv03.5-001");
  const stepper = page.getByRole("navigation", { name: "Cards in this set" });
  await expect(stepper.getByText("1 / 207")).toBeVisible();
  await expect(stepper.getByRole("link")).toHaveCount(1); // nothing before the first card

  await stepper.getByRole("link", { name: "Next card: Ivysaur" }).click();
  await expect(page).toHaveURL(/\/cards\/sv03\.5-002$/);
  await expect(page.getByRole("heading", { level: 1, name: "Ivysaur" })).toBeVisible();
  await expect(stepper.getByText("2 / 207")).toBeVisible();

  await stepper.getByRole("link", { name: "Previous card: Bulbasaur" }).click();
  await expect(page).toHaveURL(/\/cards\/sv03\.5-001$/);
});

test("a card's page links the stages before and after it", async ({ page }) => {
  const from = page.getByRole("list", { name: "Evolves from" });
  const into = page.getByRole("list", { name: "Evolves into" });

  await page.goto("/cards/sv03.5-002"); // Ivysaur, Stage 1
  await expect(from.getByRole("link", { name: "Bulbasaur" })).toBeVisible();
  await expect(into.getByRole("link", { name: "Venusaur" })).toBeVisible();

  await page.goto("/cards/sv03.5-001"); // Bulbasaur, Basic
  await expect(from).toHaveCount(0);
  await into.getByRole("link", { name: "Ivysaur" }).click();
  await expect(page).toHaveURL(/\/pokemon\/ivysaur$/);

  await page.goto("/cards/sv03.5-199"); // Charizard ex, Stage 2
  await expect(from.getByRole("link", { name: "Charmeleon" })).toBeVisible();
  await expect(into).toHaveCount(0);
});

test("card tiles show a heart for wishlist cards and have no buttons", async ({ page }) => {
  const tile = (name: string) => page.locator("li").filter({ has: page.getByRole("link", { name }) });
  const heart = page.getByRole("img", { name: "On your wishlist" });

  // Visitors: nothing but the cards.
  await page.goto("/sets/sv03.5");
  await expect(tile("Bulbasaur (sv03.5 001)")).toBeVisible();
  await expect(tile("Bulbasaur (sv03.5 001)").getByRole("button")).toHaveCount(0);
  await expect(heart).toHaveCount(0);

  const user = await createTestUser();
  try {
    await signIn(page, user, "/cards/sv03.5-002");
    await page.getByRole("button", { name: "Add to wishlist" }).click();
    await expect(page.getByRole("button", { name: /On your wishlist/ })).toBeVisible();

    await page.goto("/sets/sv03.5");
    await expect(tile("Ivysaur (sv03.5 002)").getByRole("img", { name: "On your wishlist" })).toBeVisible();
    await expect(heart).toHaveCount(1);
    await expect(tile("Ivysaur (sv03.5 002)").getByRole("button")).toHaveCount(0);
    await expect(tile("Bulbasaur (sv03.5 001)").getByRole("button")).toHaveCount(0);

    // Taking it off on the card's page takes the heart away, and the collection follows on the way back.
    await page.goto("/collection?view=wishlist");
    await page.getByRole("link", { name: /Ivysaur/ }).click();
    await page.getByRole("button", { name: /On your wishlist/ }).click();
    await expect(page.getByRole("button", { name: "Add to wishlist" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/collection\?view=wishlist$/);
    await expect(page.getByText("Your wishlist is empty.")).toBeVisible();

    await page.goto("/sets/sv03.5");
    await expect(tile("Ivysaur (sv03.5 002)")).toBeVisible();
    await expect(heart).toHaveCount(0);
  } finally {
    await deleteTestUser(user);
  }
});
