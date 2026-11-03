import { expect, test } from "@playwright/test";
import { captchaReady, createTestUser, deleteTestUser, type TestUser } from "./helpers/test-user";

// A signed-in visitor stays signed in after the access token expires: the proxy refreshes the
// session with the refresh token instead of treating the expired token as a dead session.
// Opt-in, because it waits for the token to expire: set the staging project's access token
// expiry to a short value (e.g. 120 s) in the Supabase dashboard, then run
//   E2E_SESSION_REFRESH=130 npx playwright test e2e/session-refresh.spec.ts --project=desktop
// where the number is seconds to wait (a little more than the expiry). Used before changing the
// production expiry (docs/security.md, P6).
const waitSeconds = Number(process.env.E2E_SESSION_REFRESH ?? 0);

let user: TestUser;
test.beforeEach(async () => {
  user = await createTestUser();
});
test.afterEach(async () => {
  await deleteTestUser(user);
});

test("stays signed in after the access token expires", async ({ page, context }) => {
  test.skip(!waitSeconds, "set E2E_SESSION_REFRESH to the seconds to wait");
  test.setTimeout((waitSeconds + 90) * 1000);

  await page.goto("/auth/sign-in?next=/account");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await captchaReady(page);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(`Signed in as ${user.email}`)).toBeVisible();
  const authCookies = async () =>
    (await context.cookies())
      .filter((c) => c.name.includes("-auth-token"))
      .map((c) => c.value)
      .join();
  const before = await authCookies();

  await page.waitForTimeout(waitSeconds * 1000);

  await page.goto("/account");
  await expect(page.getByText(`Signed in as ${user.email}`)).toBeVisible();
  await page.goto("/collection");
  await expect(page).toHaveURL((url) => url.pathname === "/collection");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toHaveCount(0);
  // The session cookie now holds a refreshed token.
  expect(await authCookies()).not.toBe(before);
});
