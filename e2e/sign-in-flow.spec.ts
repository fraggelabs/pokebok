import { expect, test } from "@playwright/test";
import { settled } from "./helpers/settled";
import { captchaReady, createTestUser, deleteTestUser, type TestUser } from "./helpers/test-user";

// Signing in must work on the first try, also after the browser has already prefetched personal
// pages while signed out (their prefetched copy redirects to the sign-in page). Reported on staging
// on 2026-11-03: after signing out and in again, the first attempt landed back on the sign-in form.

let user: TestUser;
test.beforeEach(async () => {
  user = await createTestUser();
});
test.afterEach(async () => {
  await deleteTestUser(user);
});

async function signInHere(page: import("@playwright/test").Page) {
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await captchaReady(page);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("signing in from a page that prefetched the collection works the first time", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the header links are in a menu on phones; the flow is the same");
  await page.goto("/");
  // Let the header's links (Collection, Account) prefetch while signed out.
  await settled(page);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Collection" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=(%2F|\/)collection/);
  await signInHere(page);
  await expect(page).toHaveURL((url) => url.pathname === "/collection");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toHaveCount(0);
});

test("signing out and in again works the first time", async ({ page, isMobile }) => {
  test.skip(isMobile, "the header links are in a menu on phones; the flow is the same");
  await page.goto("/auth/sign-in?next=/collection");
  await signInHere(page);
  await expect(page).toHaveURL((url) => url.pathname === "/collection");

  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  await settled(page);

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Collection" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in/);
  await signInHere(page);
  await expect(page).toHaveURL((url) => url.pathname === "/collection");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toHaveCount(0);
});

// The CAPTCHA box is hidden, so a check that cannot run (e.g. a blocker stops Cloudflare) must be
// explained, and the form must not submit without a token.
test("explains a security check that cannot run", async ({ page }) => {
  test.skip(!process.env.E2E_TURNSTILE, "no CAPTCHA configured");
  await page.route("https://challenges.cloudflare.com/**", (route) => route.abort());
  await page.goto("/auth/sign-in");
  await expect(page.getByRole("alert").filter({ hasText: "The security check could not run" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
});

test("signing in through the account icon works the first time", async ({ page, isMobile }) => {
  test.skip(isMobile, "the header links are in a menu on phones; the flow is the same");
  await page.goto("/");
  await settled(page);
  await page.getByRole("banner").getByRole("link", { name: "Account" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in/);
  await signInHere(page);
  await expect(page).toHaveURL((url) => url.pathname === "/account");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toHaveCount(0);
});
