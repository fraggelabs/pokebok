import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  apiSignIn,
  captchaReady,
  createTestUser,
  deleteTestUser,
  enrollTotp,
  setRole,
  signIn,
  userDataRows,
  userExists,
  type TestUser,
} from "./helpers/test-user";
import { totp } from "./helpers/totp";
import { settled } from "./helpers/settled";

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

test("signed-out visitors go to sign-in before the page starts, keeping the way back", async ({
  page,
  request,
}) => {
  // A redirect as the very first answer: no loading shell of the page comes first.
  for (const path of ["/collection", "/account", "/collection?view=wishlist"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers().location, path).toBe(`/auth/sign-in?next=${encodeURIComponent(path)}`);
  }

  await page.goto("/collection?view=wishlist");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await captchaReady(page);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/collection\?view=wishlist$/);
});

test("wrong password shows a generic error", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("definitely-not-the-password");
  await captchaReady(page);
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
  await page.goto("/collection?set=sv03.5");
  await expect(page.getByText("1 of 207 cards, 206 missing.")).toBeVisible();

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

  // The collection opens on the owned cards; the wishlist is one click away on the same page.
  await page.goto("/collection");
  await expect(page.getByText("Your album is empty.")).toBeVisible();
  const views = page.getByRole("navigation", { name: "Collection views" });
  await views.getByRole("link", { name: /^Wishlist/ }).click();
  await expect(page).toHaveURL(/\/collection\?view=wishlist$/);
  await expect(page.getByRole("heading", { level: 1, name: "Your collection" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Charizard ex \(sv03\.5 006\)/ })).toBeVisible();

  // "All" shows it too, marked as a wishlist card.
  await views.getByRole("link", { name: /^All/ }).click();
  await expect(page).toHaveURL(/\/collection\?view=all$/);
  await expect(
    page.getByRole("link", { name: /Charizard ex \(sv03\.5 006\).*On your wishlist/ }),
  ).toBeVisible();

  await page.goto("/cards/sv03.5-006");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goto("/collection?view=wishlist");
  await expect(page.getByText("Your wishlist is empty.")).toBeVisible();
});

test("a set opens on owned cards, and All shows the rest darkened", async ({ page }) => {
  await signIn(page, user, "/cards/sv03.5-199");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();

  // A set opens on the cards you own.
  await page.goto("/collection?set=sv03.5");
  await expect(page.getByText("1 of 207 cards, 206 missing.")).toBeVisible();
  const tabs = page.getByRole("navigation", { name: "Show cards" });
  await expect(tabs.getByRole("link", { name: "Owned" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: /Charizard ex \(sv03\.5 199\)/ })).toBeVisible();

  await tabs.getByRole("link", { name: "All" }).click();
  await expect(page).toHaveURL(/set=sv03\.5&show=all/);
  const tile = (name: string) => page.locator("li").filter({ has: page.getByRole("link", { name }) });
  const bulbasaur = tile("Bulbasaur (sv03.5 001)");
  await expect(bulbasaur.locator("[data-unowned]")).toHaveCount(1);
  await expect(tile("Charizard ex (sv03.5 199)").locator("[data-unowned]")).toHaveCount(0);

  // Cards are added on their own page; coming back, the card is bright and the numbers follow.
  await expect(bulbasaur.getByRole("button")).toHaveCount(0);
  await bulbasaur.getByRole("link").click();
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByText("2 of 207 cards, 205 missing.")).toBeVisible();
  await expect(bulbasaur.locator("[data-unowned]")).toHaveCount(0);

  await tile("Ivysaur (sv03.5 002)").getByRole("link").click();
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page.getByRole("button", { name: /On your wishlist/ })).toBeVisible();
  await page.goBack();

  await tabs.getByRole("link", { name: "Wishlist" }).click();
  await expect(page).toHaveURL(/set=sv03\.5&show=wishlist/);
  await expect(page.getByRole("link", { name: /Ivysaur \(sv03\.5 002\)/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Bulbasaur/ })).toHaveCount(0);
});

test("the collection does not scroll sideways on phones", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone layout check");
  await signIn(page, user, "/cards/sv03.5-199");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  for (const path of ["/collection", "/collection?view=all", "/collection?set=sv03.5&show=all"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: "Your collection" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBe(0);
  }
  // The sets fold out as a list that wraps within the page, and choosing one closes it.
  await page.goto("/collection");
  await page.getByText("Your sets (1)").click();
  await page.getByRole("link", { name: /151/ }).click();
  await expect(page).toHaveURL(/\/collection\?set=sv03\.5$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("old collection links lead to the one page", async ({ page }) => {
  await signIn(page, user, "/collection");
  await page.goto("/collection/wishlist");
  await expect(page).toHaveURL(/\/collection\?view=wishlist$/);
  await page.goto("/collection/album");
  await expect(page).toHaveURL(/\/collection$/);
  await page.goto("/collection/album?q=charizard");
  await expect(page).toHaveURL(/\/collection\?q=charizard$/);
});

test("collection filters narrow the owned cards", async ({ page }) => {
  await signIn(page, user, "/cards/sv03.5-199");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goto("/cards/swsh9-176");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();

  await page.goto("/collection?q=charizard");
  await expect(page.getByText("1 of 2 cards")).toBeVisible();
  await expect(page.getByRole("link", { name: /Charizard ex/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Arceus VSTAR/ })).toHaveCount(0);

  await page.goto("/collection");
  await page.getByRole("search").getByRole("searchbox").fill("arceus");
  await page.getByRole("search").getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/q=arceus/);
  await expect(page.getByRole("link", { name: /Arceus VSTAR/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Charizard ex/ })).toHaveCount(0);
});

test("collection and account pages have no WCAG A/AA violations", async ({ page, isMobile }) => {
  test.skip(isMobile, "layout-independent; desktop is enough");
  // Ten pages (five, in light and dark), each waited on and scanned by axe.
  test.setTimeout(300_000);
  await signIn(page, user, "/cards/sv03.5-199");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goto("/cards/sv03.5-006");
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page.getByRole("button", { name: /On your wishlist/ })).toBeVisible();

  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    for (const path of [
      "/collection",
      "/collection?view=wishlist",
      "/collection?view=all",
      "/collection?set=sv03.5&show=all",
      "/account",
    ]) {
      await page.goto(path);
      await settled(page);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        // The logo's salmon "Bok" has no contrast minimum (a logo; see a11y.spec.ts).
        .exclude(".text-brand")
        .analyze();
      expect(
        results.violations.map(
          (v) =>
            `${scheme} ${path}: ${v.id} ${v.nodes
              .map((n) => n.target.join(" "))
              .slice(0, 3)
              .join(", ")}`,
        ),
      ).toEqual([]);
    }
  }
});

test("two-step verification: set it up, then sign-in asks for a code", async ({ page }) => {
  test.setTimeout(120_000); // waits once for the app's next 30-second code
  await signIn(page, user, "/account");
  await page.getByRole("button", { name: "Set up two-step verification" }).click();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
  const secret = (await page.locator("code").first().textContent())!.trim();
  await page.getByLabel("Code from the app").fill(totp(secret));
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Two-step verification is on" })).toBeVisible();
  user.totpSecret = secret;

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");

  // Password alone opens nothing: the code form comes first, also for direct links.
  await page.goto("/auth/sign-in?next=/collection");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await captchaReady(page);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/auth\/mfa\?next=%2Fcollection/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth\/mfa\?next=%2Faccount/);
  await page.getByLabel("Code").fill("000000");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "didn't work" })).toBeVisible();
  await page.getByLabel("Code").fill(totp(secret));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL("/account");

  // Account-changing actions need a fresh code, not just the open session.
  const emailForm = page.locator("form").filter({ has: page.getByLabel("New email address") });
  await emailForm.getByLabel("New email address").fill(`changed-${user.email}`);
  await emailForm.getByRole("button", { name: "Change email" }).click();
  await expect(emailForm.getByRole("alert")).toHaveText(/6-digit code/);

  const offForm = page.locator("form").filter({ has: page.getByRole("button", { name: "Turn off" }) });
  await offForm.getByLabel("Code from your authenticator app").fill("000000");
  await offForm.getByRole("button", { name: "Turn off" }).click();
  await expect(offForm.getByRole("alert")).toHaveText(/didn't work/);
  // A new code, as the app would show one: the last one may already have been used.
  await page.waitForTimeout(31_000 - (Date.now() % 30_000));
  await offForm.getByLabel("Code from your authenticator app").fill(totp(secret));
  await offForm.getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Two-step verification is off" })).toBeVisible();
  user.totpSecret = undefined;
});

test("with two-step verification on, a password-only session cannot touch the data", async () => {
  await enrollTotp(user);
  // apiSignIn throws if the sign-in itself fails, so the checks below test the database rule.
  const { client } = await apiSignIn(user);
  const insert = await client.from("collection_items").insert({ card_id: "sv03.5-199" });
  expect(insert.error).not.toBeNull();
  const read = await client.from("profiles").select("user_id");
  expect(read.data).toEqual([]);
});

test("admins without two-step verification are sent to set it up", async ({ page }) => {
  await setRole(user, "admin");
  await signIn(page, user, "/account");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/account\?mfa=admin/);
  await expect(page.getByText("The admin pages need two-step verification")).toBeVisible();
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
  await page.getByRole("region", { name: "Profile" }).getByRole("button", { name: "Save" }).click();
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

test("deleting the account requires confirmation and the password, and removes the user", async ({
  page,
}) => {
  // Data in every part of the account, so the test shows it all goes.
  await signIn(page, user, "/cards/sv03.5-199");
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
  await page.goto("/cards/sv03.5-006");
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page.getByRole("button", { name: /On your wishlist/ })).toBeVisible();
  expect(await userDataRows(user.id)).toBe(3); // profile, collection, wishlist

  await page.goto("/account");
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Delete my account" }) });
  const confirm = form.getByLabel('Type "DELETE" to confirm');
  await confirm.fill("delete");
  await form.getByLabel("Current password").fill(user.password);
  await captchaReady(form);
  await form.getByRole("button", { name: "Delete my account" }).click();
  await expect(form.getByRole("alert")).toHaveText("Type DELETE to confirm.");
  expect(await userExists(user.id)).toBe(true);

  await confirm.fill("DELETE");
  await form.getByLabel("Current password").fill("Not-the-password-1!");
  await captchaReady(form);
  await form.getByRole("button", { name: "Delete my account" }).click();
  await expect(form.getByRole("alert")).toHaveText("That isn't your current password.");
  expect(await userExists(user.id)).toBe(true);

  // The form clears after each attempt.
  await confirm.fill("DELETE");
  await form.getByLabel("Current password").fill(user.password);
  await captchaReady(form);
  await form.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/\?account=deleted/);
  expect(await userExists(user.id)).toBe(false);
  expect(await userDataRows(user.id)).toBe(0);
});

test("changing email or password needs the current password", async ({ page }) => {
  await signIn(page, user, "/account");
  const emailForm = page.locator("form").filter({ has: page.getByLabel("New email address") });
  await emailForm.getByLabel("New email address").fill(`changed-${user.email}`);
  await emailForm.getByRole("button", { name: "Change email" }).click();
  await expect(emailForm.getByRole("alert")).toHaveText("Enter your current password.");

  const newField = page.getByLabel("New password", { exact: true });
  const passwordForm = page.locator("form").filter({ has: newField });
  const newPassword = `${user.password}-New2!`;
  const fill = async (current: string) => {
    await newField.fill(newPassword);
    await passwordForm.getByLabel("Repeat new password").fill(newPassword);
    await passwordForm.getByLabel("Current password").fill(current);
  };
  await fill("Not-the-password-1!");
  await captchaReady(passwordForm);
  await passwordForm.getByRole("button", { name: "Change password" }).click();
  await expect(passwordForm.getByRole("alert")).toHaveText("That isn't your current password.");

  await fill(user.password); // the form clears after each attempt
  await captchaReady(passwordForm);
  await passwordForm.getByRole("button", { name: "Change password" }).click();
  await expect(passwordForm.getByRole("status")).toHaveText("Your password has been changed.");
  // The user's own session survives the extra sign-in that checked the password.
  await page.reload();
  await expect(page).toHaveURL("/account");
});
