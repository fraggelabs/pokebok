/**
 * Security tests of the site itself (headers, sessions, redirects, CSRF, XSS, protected endpoints),
 * run against a local production build connected to the staging project. The database-level rules
 * (one user against another, mass assignment, escalation) are in
 * tests/integration/security.integration.test.ts. See docs/security.md.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  apiSignIn,
  captchaReady,
  createTestUser,
  deleteTestUser,
  signIn,
  type TestUser,
} from "./helpers/test-user";

const CARD = "sv03.5-199";
const OTHER_CARD = "sv03.5-006";

let alice: TestUser;
let bob: TestUser;
test.beforeEach(async () => {
  [alice, bob] = await Promise.all([createTestUser(), createTestUser()]);
});
test.afterEach(async () => {
  await Promise.all([deleteTestUser(alice), deleteTestUser(bob)]);
});

/** Fails the test if the page ever opens a JavaScript dialog (an injected alert() ran). */
function forbidDialogs(page: Page) {
  page.on("dialog", (dialog) => {
    throw new Error(`Injected script ran: dialog "${dialog.message()}"`);
  });
}

test.describe("HTTP security headers", () => {
  for (const path of ["/", "/auth/sign-in", `/cards/${CARD}`]) {
    test(`are set on ${path}`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      const headers = response.headers();
      const csp = headers["content-security-policy"] ?? "";
      for (const directive of [
        "default-src 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ])
        expect(csp).toContain(directive);
      expect(csp).not.toContain("'unsafe-eval'");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["strict-transport-security"]).toContain("max-age=63072000");
      expect(headers["permissions-policy"]).toContain("camera=()");
      expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
      expect(headers["x-powered-by"]).toBeUndefined();
    });
  }
});

test.describe("sessions", () => {
  test("auth cookies are first-party and SameSite=Lax", async ({ page, context }) => {
    await signIn(page, alice, "/collection");
    const auth = (await context.cookies()).filter((c) => c.name.startsWith("sb-"));
    expect(auth.length).toBeGreaterThan(0);
    for (const cookie of auth) {
      expect(cookie.sameSite).toBe("Lax");
      expect(cookie.domain).toBe("localhost");
    }
  });

  test("signing out closes the personal pages", async ({ page }) => {
    await signIn(page, alice, "/collection");
    await page.goto("/account");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/");
    await page.goto("/collection");
    await expect(page).toHaveURL(/\/auth\/sign-in/);
  });

  test("a session copied before sign-out no longer opens personal pages", async ({ page, browser }) => {
    await signIn(page, alice, "/collection");
    const stolen = await page.context().storageState();
    await page.goto("/account");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/");

    // An attacker who copied the cookies earlier replays them in a fresh browser.
    const attacker = await browser.newContext({ storageState: stolen });
    const replay = await attacker.newPage();
    await replay.goto("/account");
    await expect(replay).toHaveURL(/\/auth\/sign-in/);
    await attacker.close();
  });
});

test.describe("redirects after sign-in stay on the site", () => {
  for (const next of ["//evil.example/", "https://evil.example/", "/\\evil.example", "/%2F%2Fevil.example"]) {
    test(`next=${next}`, async ({ page }) => {
      await page.goto(`/auth/sign-in?next=${encodeURIComponent(next)}`);
      await page.getByLabel("Email").fill(alice.email);
      await page.getByLabel("Password").fill(alice.password);
      await captchaReady(page);
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.waitForURL((url) => !url.pathname.startsWith("/auth/sign-in"));
      expect(new URL(page.url()).host).toBe("localhost:3100");
    });
  }

  test("a broken email link goes to the sign-in page", async ({ page }) => {
    await page.goto("/auth/callback?code=not-a-real-code&next=//evil.example");
    await expect(page).toHaveURL(/\/auth\/sign-in\?error=link/);
  });
});

test("Server Functions refuse requests from another site (CSRF)", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await page.getByLabel("Email").fill(alice.email);
  await page.getByLabel("Password").fill("Not-the-password-1!");
  await captchaReady(page);
  const [action] = await Promise.all([
    page.waitForRequest((r) => r.method() === "POST" && !!r.headers()["next-action"]),
    page.getByRole("button", { name: "Sign in" }).click(),
  ]);
  const headers = await action.allHeaders();
  const replay = (origin: string) =>
    page.request.post(action.url(), {
      headers: { ...Object.fromEntries(Object.entries(headers).filter(([k]) => !k.startsWith(":"))), origin },
      data: action.postDataBuffer() ?? undefined,
      maxRedirects: 0,
    });

  // The same request from the site itself is answered (proves the replay is well-formed)...
  const own = await replay("http://localhost:3100");
  expect(own.status()).toBe(200);
  // ...but not when a foreign page sends it.
  const foreign = await replay("https://evil.example");
  expect(foreign.status()).toBeGreaterThanOrEqual(400);
  expect(await foreign.text()).not.toContain("Incorrect email or password");
});

test.describe("cross-site scripting", () => {
  test("search terms are shown as text, not run", async ({ page }) => {
    forbidDialogs(page);
    const payload = `"><img src=x onerror=alert(1)><script>alert(2)</script>`;
    const response = await page.goto(`/search?q=${encodeURIComponent(payload)}`);
    expect(response?.status()).toBe(200);
    await expect(page.locator("img[src='x']")).toHaveCount(0);
  });

  test("a display name is stored and shown as text", async ({ page }) => {
    forbidDialogs(page);
    await signIn(page, alice, "/account");
    const payload = `<img src=x onerror=alert(1)>`;
    const form = page.locator("form").filter({ has: page.getByLabel("Display name") });
    await form.getByLabel("Display name").fill(payload);
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form.getByRole("status")).toHaveText("Saved.");
    await page.reload();
    await expect(page.getByLabel("Display name")).toHaveValue(payload);
    await expect(page.locator("img[src='x']")).toHaveCount(0);
  });

  test("odd input in URLs gives a clean Not found page, without internals", async ({ page }) => {
    // Pages stream, so "Not found" arrives with HTTP 200 (like every missing card); the page
    // itself must say so, and no error page or internal detail may show.
    for (const path of [
      `/cards/${encodeURIComponent("' or 1=1--")}`,
      `/cards/${encodeURIComponent("<script>alert(1)</script>")}`,
      "/sets/%00",
      "/illustrators/..%2F..%2Fetc",
      `/pokemon/${encodeURIComponent("pikachu' union select")}`,
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: "Not found" }), path).toBeVisible();
      const body = await page.content();
      expect(body, path).not.toMatch(/at \w+ \(|node_modules|PostgrestError|Catalog query failed|stack/i);
    }
  });
});

test.describe("protected endpoints", () => {
  test("the cron job needs its secret", async ({ request }) => {
    expect((await request.get("/api/cron/daily")).status()).toBe(401);
    const wrong = await request.get("/api/cron/daily", { headers: { authorization: "Bearer guess" } });
    expect(wrong.status()).toBe(401);
  });

  test("the data export needs a session and holds only the user's own data", async ({ page, request }) => {
    expect((await request.get("/account/export")).status()).toBe(401);

    const { client } = await apiSignIn(bob);
    const added = await client.from("collection_items").insert({ card_id: OTHER_CARD });
    expect(added.error).toBeNull();

    await signIn(page, alice, `/cards/${CARD}`);
    await page.getByRole("button", { name: "Add to collection" }).click();
    await expect(page.getByRole("button", { name: /In your collection/ })).toBeVisible();
    const response = await page.request.get("/account/export");
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    const data = (await response.json()) as { account: { email: string }; collection: { card_id: string }[] };
    expect(data.account.email).toBe(alice.email);
    expect(data.collection.map((c) => c.card_id)).toEqual([CARD]);
    expect(JSON.stringify(data)).not.toContain(bob.email);
  });

  test("a regular user gets a 404 for the admin pages", async ({ page }) => {
    await signIn(page, alice, "/collection");
    // The page streams, so the HTTP status is sent before the role check finishes (200); what
    // matters is that nothing of the admin area is shown.
    for (const path of ["/admin", "/admin/review", "/admin/tags", "/admin/system", `/admin/cards/${CARD}`]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: "Not found" }), path).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Admin" }), path).toHaveCount(0);
      await expect(page.getByText("Tag review"), path).toHaveCount(0);
    }
  });
});
