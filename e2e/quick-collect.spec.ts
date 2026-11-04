import { expect, test } from "@playwright/test";
import { createTestUser, deleteTestUser, signIn } from "./helpers/test-user";

test("visitors see no collect buttons on card tiles", async ({ page }) => {
  await page.goto("/sets/sv03.5");
  await expect(page.getByRole("link", { name: /Charizard ex/ }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /to your collection/ })).toHaveCount(0);
});

test("cards can be collected and wishlisted straight from a tile", async ({ page }) => {
  const user = await createTestUser();
  try {
    await signIn(page, user, "/sets/sv03.5");
    // A set can hold several prints of a Pokémon: work within one tile each.
    const tile = (name: string) => page.locator("li").filter({ has: page.getByRole("link", { name }) });
    const bulbasaur = tile("Bulbasaur (sv03.5 001)");
    const ivysaur = tile("Ivysaur (sv03.5 002)");

    await bulbasaur.getByRole("button", { name: "Add Bulbasaur to your collection" }).click();
    // An owned card has no buttons on its tile: removing it happens on its own page.
    await expect(bulbasaur.getByRole("button")).toHaveCount(0);
    await ivysaur.getByRole("button", { name: "Add Ivysaur to your wishlist" }).click();
    await expect(ivysaur.getByRole("button", { name: "Remove Ivysaur from your wishlist" })).toBeVisible();

    // Owning a wishlisted card takes it off the wishlist.
    await ivysaur.getByRole("button", { name: "Add Ivysaur to your collection" }).click();
    await expect(ivysaur.getByRole("button")).toHaveCount(0);

    await page.goto("/collection");
    await expect(page.getByRole("link", { name: /Bulbasaur/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Ivysaur/ })).toBeVisible();
    await page.goto("/collection?view=wishlist");
    await expect(page.getByText("Your wishlist is empty.")).toBeVisible();

    // The state is read back on a fresh visit.
    await page.goto("/sets/sv03.5");
    await expect(
      tile("Venusaur ex (sv03.5 003)").getByRole("button", { name: "Add Venusaur ex to your collection" }),
    ).toBeVisible();
    await expect(bulbasaur.getByRole("button")).toHaveCount(0);
  } finally {
    await deleteTestUser(user);
  }
});
