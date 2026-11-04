import { expect, test } from "@playwright/test";
import { createTestUser, deleteTestUser, signIn } from "./helpers/test-user";

const value = (page: import("@playwright/test").Page) =>
  page.getByText("Estimated value", { exact: true }).locator("..");

test("card pages show an estimated value in euros to visitors", async ({ page }) => {
  await page.goto("/cards/sv03.5-199");
  await expect(value(page)).toContainText(/€[\d,.]+/);
  await expect(value(page)).toContainText("Cardmarket price trend");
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
    await expect(overview).toContainText("Estimated values from Cardmarket price trends.");
  } finally {
    await deleteTestUser(user);
  }
});
