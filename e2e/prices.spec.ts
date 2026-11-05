import { expect, test } from "@playwright/test";
import { createTestUser, deleteTestUser, signIn } from "./helpers/test-user";

const value = (page: import("@playwright/test").Page) =>
  page.getByText("Estimated value", { exact: true }).locator("..");

test("card pages show an estimated value in euros to visitors", async ({ page }) => {
  await page.goto("/cards/sv03.5-199");
  await expect(value(page)).toContainText(/€[\d,.]+/);
  await expect(value(page)).toContainText("Cardmarket price trend");
});

test("a card printed in two finishes names the finish of each price", async ({ page }) => {
  await page.goto("/cards/sv03.5-002");
  await expect(value(page).getByText("No foil", { exact: true })).toBeVisible();
  await expect(value(page).getByText("Reverse holo", { exact: true })).toBeVisible();
  await expect(value(page)).toContainText(/No foil\s*€[\d,.]+\s*Reverse holo\s*€[\d,.]+/);

  // A card with one finish has one price, also when Cardmarket lists a figure for another.
  await page.goto("/cards/sv03.5-199");
  await expect(value(page).getByText("Reverse holo", { exact: true })).toHaveCount(0);
  await expect(value(page).locator("dd")).toHaveCount(1);
});

test("card pages link to the card on Cardmarket in a new tab", async ({ page }) => {
  await page.goto("/cards/sv03.5-199");
  const link = page.getByRole("link", { name: /See offers on Cardmarket/ });
  await expect(link).toHaveAttribute(
    "href",
    /^https:\/\/www\.cardmarket\.com\/en\/Pokemon\/Products\?idProduct=\d+$/,
  );
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

test("a card sharing a Cardmarket product with another shows no value and no link", async ({ page }) => {
  // TCGdex gives Stonjourner the id and price of Stonjourner V on the next number.
  await page.goto("/cards/swsh1-114");
  await expect(page.getByRole("heading", { name: /Stonjourner/ }).first()).toBeVisible();
  await expect(page.getByText("Estimated value", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /See offers on Cardmarket/ })).toHaveCount(0);
});

test("a chosen currency is used for card values and the collection's total", async ({ page }) => {
  const user = await createTestUser();
  try {
    await signIn(page, user, "/account");
    const currency = page.getByRole("region", { name: "Currency" });
    await currency.getByLabel("Currency").selectOption("SEK");
    await currency.getByRole("button", { name: "Save" }).click();
    await expect(currency.getByText("Saved.")).toBeVisible();
    await expect(currency.getByLabel("Currency")).toHaveValue("SEK");

    await page.goto("/cards/sv03.5-199");
    await expect(value(page)).toContainText(/SEK\s[\d,]+/);
    await page.getByRole("button", { name: "Add to collection" }).click();
    await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();

    await page.goto("/collection");
    const overview = page.getByRole("region", { name: "Overview" });
    await expect(overview.getByText("Owned", { exact: true }).locator("..")).toContainText(/SEK\s[\d,]+/);
    await expect(overview).toContainText(
      "Estimated values from Cardmarket price trends, not counting reverse holo or cards without a value.",
    );
  } finally {
    await deleteTestUser(user);
  }
});
