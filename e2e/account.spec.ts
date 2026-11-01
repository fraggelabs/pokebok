import AxeBuilder from "@axe-core/playwright";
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
  await signIn(page, user, "/cards/sv03.5-199");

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
  await expect(page.getByRole("link", { name: /Charizard ex \(sv03\.5 199\)/ })).toBeVisible();
  await expect(page.getByText("151").first()).toBeVisible();

  await page.goto("/sets/sv03.5");
  await expect(page.getByText(/You own\s*1\s*of 207 cards/)).toBeVisible();

  await page.goto("/cards/sv03.5-199");
  await page.getByRole("button", { name: /In your collection/ }).click();
  await expect(page.getByRole("button", { name: "Add to collection" })).toBeVisible();
  await page.goto("/collection");
  await expect(page.getByText("Your album is empty.")).toBeVisible();
});

test("wishlist is separate and collecting removes the card from it", async ({ page }) => {
  await signIn(page, user, "/cards/sv03.5-006");
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page.getByRole("button", { name: /On your wishlist/ })).toBeVisible();

  // The overview shows a glimpse of both lists; the wishlist's button opens the whole list.
  await page.goto("/collection");
  await expect(page.getByText("Your album is empty.")).toBeVisible();
  const wishlist = page.getByRole("region", { name: "Wishlist" });
  await expect(wishlist.getByRole("link", { name: /Charizard ex \(sv03\.5 006\)/ })).toBeVisible();
  await wishlist.getByRole("link", { name: "Open your wishlist" }).click();
  await expect(page).toHaveURL(/\/collection\/wishlist$/);
  await expect(page.getByRole("heading", { level: 1, name: "Your wishlist" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Charizard ex \(sv03\.5 006\)/ })).toBeVisible();

  await page.goto("/cards/sv03.5-006");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goto("/collection/wishlist");
  await expect(page.getByText("Your wishlist is empty.")).toBeVisible();
});

test("the collection overview does not scroll sideways on phones", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone layout check");
  await signIn(page, user, "/cards/sv03.5-199");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goto("/collection");
  await expect(page.getByRole("link", { name: "Open your collection" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("old collection links lead to the new lists", async ({ page }) => {
  await signIn(page, user, "/collection?view=wishlist");
  await expect(page).toHaveURL(/\/collection\/wishlist$/);
  await page.goto("/collection?set=swsh9&sort=set");
  await expect(page).toHaveURL(/\/collection\/album\?set=swsh9&sort=set$/);
});

test("collection filters narrow the album", async ({ page }) => {
  await signIn(page, user, "/cards/sv03.5-199");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goto("/cards/swsh9-176");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();

  await page.goto("/collection/album?set=swsh9");
  await expect(page.getByText("1 of 2 cards")).toBeVisible();
  await expect(page.getByRole("link", { name: /Arceus VSTAR/ })).toBeVisible();
  await page.goto("/collection/album?q=charizard");
  await expect(page.getByRole("link", { name: /Charizard ex/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Arceus VSTAR/ })).toHaveCount(0);
});

test("collection pages have no WCAG A/AA violations", async ({ page, isMobile }) => {
  test.skip(isMobile, "layout-independent; desktop is enough");
  await signIn(page, user, "/cards/sv03.5-199");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goto("/cards/sv03.5-006");
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page.getByRole("button", { name: /On your wishlist/ })).toBeVisible();

  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    for (const path of ["/collection", "/collection/album", "/collection/wishlist"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(results.violations.map((v) => `${scheme} ${path}: ${v.id}`)).toEqual([]);
    }
  }
});

test("export contains the user's own data", async ({ page }) => {
  await signIn(page, user, "/cards/sv03.5-199");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();

  const response = await page.request.get("/account/export");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-disposition"]).toContain("attachment");
  const body = await response.json();
  expect(body.account.email).toBe(user.email);
  expect(body.collection.map((c: { card_id: string }) => c.card_id)).toEqual(["sv03.5-199"]);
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
