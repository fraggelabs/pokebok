import { expect, test } from "@playwright/test";
import { createTestUser, deleteTestUser, signIn, userExists, type TestUser } from "./helpers/test-user";

// Each test gets its own throwaway user; the two projects (desktop, mobile) run in parallel.
let user: TestUser;
test.beforeEach(async () => {
  user = await createTestUser();
});
test.afterEach(async () => {
  await deleteTestUser(user);
});

test("personal pages require signing in", async ({ page }) => {
  await page.goto("/collection");
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=(%2F|\/)collection/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=(%2F|\/)account/);
});

test("wrong password shows a generic error", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("definitely-not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Incorrect email or password." })).toBeVisible();
});

test("sign-up validates the password before contacting the server", async ({ page }) => {
  await page.goto("/auth/sign-up");
  await page.getByLabel("Email").fill("new-collector@example.com");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "at least 10 characters" })).toBeVisible();
});

test("collect a card, see it in the album and set progress, then remove it", async ({ page }) => {
  await signIn(page, user, "/cards/SV2a-201");

  const collect = page.getByRole("button", { name: "Add to collection" });
  await expect(page.getByRole("button", { name: "Add to wishlist" })).toBeVisible();
  await collect.click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Owned cards don't offer a wishlist action.
  await expect(page.getByRole("button", { name: "Add to wishlist" })).toHaveCount(0);

  await page.goto("/collection");
  await expect(page.getByRole("link", { name: /Charizard ex \(SV2a 201\)/ })).toBeVisible();
  await expect(page.getByText("Pokémon Card 151").first()).toBeVisible();

  await page.goto("/sets/SV2a");
  await expect(page.getByText(/You own\s*1\s*of 210 cards/)).toBeVisible();

  await page.goto("/cards/SV2a-201");
  await page.getByRole("button", { name: /In your collection/ }).click();
  await expect(page.getByRole("button", { name: "Add to collection" })).toBeVisible();
  await page.goto("/collection");
  await expect(page.getByText("Your album is empty.")).toBeVisible();
});

test("wishlist is separate and collecting removes the card from it", async ({ page }) => {
  await signIn(page, user, "/cards/SV2a-006");
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page.getByRole("button", { name: /On your wishlist/ })).toBeVisible();

  await page.goto("/collection?view=wishlist");
  await expect(page.getByRole("link", { name: /Charizard ex \(SV2a 006\)/ })).toBeVisible();
  await page.goto("/collection");
  await expect(page.getByText("Your album is empty.")).toBeVisible();

  await page.goto("/cards/SV2a-006");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goto("/collection?view=wishlist");
  await expect(page.getByText("Your wishlist is empty.")).toBeVisible();
});

test("collection filters narrow the album", async ({ page }) => {
  await signIn(page, user, "/cards/SV2a-201");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goto("/cards/S12a-262");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();

  await page.goto("/collection?set=S12a");
  await expect(page.getByText("1 of 2 cards")).toBeVisible();
  await expect(page.getByRole("link", { name: /Arceus VSTAR/ })).toBeVisible();
  await page.goto("/collection?q=%E3%83%AA%E3%82%B6%E3%83%BC%E3%83%89%E3%83%B3");
  await expect(page.getByRole("link", { name: /Charizard ex/ })).toBeVisible();
});

test("export contains the user's own data", async ({ page }) => {
  await signIn(page, user, "/cards/SV2a-201");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();

  const response = await page.request.get("/account/export");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-disposition"]).toContain("attachment");
  const body = await response.json();
  expect(body.account.email).toBe(user.email);
  expect(body.collection.map((c: { card_id: string }) => c.card_id)).toEqual(["SV2a-201"]);
});

test("export refuses anonymous requests", async ({ request }) => {
  expect((await request.get("/account/export")).status()).toBe(401);
});

test("display name can be saved", async ({ page }) => {
  await signIn(page, user, "/account");
  await page.getByLabel("Display name").fill("Kanto Collector");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue("Kanto Collector");
});

test("sign out ends the session", async ({ page }) => {
  await signIn(page, user, "/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/collection");
  await expect(page).toHaveURL(/\/auth\/sign-in/);
});

test("deleting the account requires confirmation and removes the user", async ({ page }) => {
  await signIn(page, user, "/account");
  const confirm = page.getByLabel('Type "DELETE" to confirm');
  await confirm.fill("delete");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Type DELETE to confirm." })).toBeVisible();
  expect(await userExists(user.id)).toBe(true);

  await confirm.fill("DELETE");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/\?account=deleted/);
  expect(await userExists(user.id)).toBe(false);
});
