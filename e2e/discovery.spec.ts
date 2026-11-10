import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  admin,
  createTestUser,
  deleteTestUser,
  enrollTotp,
  signIn,
  type TestUser,
} from "./helpers/test-user";

test("homepage shows the latest sets and cards", async ({ page }) => {
  await page.goto("/");
  const sets = page.getByRole("region", { name: "Latest sets" });
  await expect(sets.locator('a[href^="/sets/"]').first()).toBeVisible();
  const cards = page.getByRole("region", { name: "Latest cards" });
  await expect(cards.locator('a[href^="/cards/"]').first()).toBeVisible();
});

test("latest cards link to every new card, in pages", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("region", { name: "Latest cards" }).getByRole("link", { name: "View all" }).click();
  await expect(page).toHaveURL("/new");
  await expect(page.getByRole("heading", { level: 1, name: "New cards" })).toBeVisible();
  // Only visible links: after a client-side visit the previous page stays in the DOM, hidden.
  const cards = page.locator('main a[href^="/cards/"]:visible');
  await expect(cards.first()).toBeVisible();
  const pager = page.getByRole("navigation", { name: "Pages" });
  if (await pager.isVisible()) {
    await expect(cards).toHaveCount(48);
    await pager.getByRole("link", { name: "Next" }).click();
    await expect(page).toHaveURL("/new/page/2");
    await expect(cards.first()).toBeVisible();
  }
});

test("homepage shows a featured illustrator", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Featured illustrator")).toBeVisible();
  await expect(page.getByRole("link", { name: /^See all \d+ cards$/ })).toBeVisible();
});

/** An approved tag with one of its cards, read from the database (tags are reviewed by hand). */
async function approvedTag() {
  const db = admin();
  const { data } = await db
    .from("card_tags")
    .select("card_id, tags!inner(slug, name_en), cards!inner(name_en, has_image)")
    .eq("status", "approved")
    .eq("cards.has_image", true)
    .not("tags.slug", "like", "e2e-%")
    .limit(1)
    .maybeSingle();
  const row = data as unknown as {
    card_id: string;
    tags: { slug: string; name_en: string };
    cards: { name_en: string };
  } | null;
  return row && { cardId: row.card_id, cardName: row.cards.name_en, ...row.tags };
}

test("themes page lists themes and tags", async ({ page }) => {
  const tag = await approvedTag();
  test.skip(!tag, "no approved artwork tags yet (review them at /admin/review)");
  await page.goto("/themes");
  await expect(page.getByRole("link", { name: /Winter Wonderland/ })).toBeVisible();
  await page.goto(`/tags/${tag!.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: tag!.name_en })).toBeVisible();
  const first = await page.locator('main a[href^="/cards/"]').first().getAttribute("href");
  expect(await hasApprovedTag(decodeURIComponent(first!.slice("/cards/".length)), tag!.slug)).toBe(true);
});

test("long themes are split into pages of 48 cards", async ({ page }) => {
  await page.goto("/themes/big-skies");
  const pager = page.getByRole("navigation", { name: "Pages" });
  test.skip(!(await pager.isVisible()), "the theme fits on one page");
  await expect(page.locator('main a[href^="/cards/"]')).toHaveCount(48);
  await pager.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/\/themes\/big-skies\/page\/2$/);
  await expect(pager.locator('[aria-current="page"]')).toHaveText("2");
  await expect(page.locator('main a[href^="/cards/"]').first()).toBeVisible();
  // There is no /page/1 (page 1 is the theme itself), and no page past the end. (A streamed page
  // can already have sent status 200, so check what it shows.)
  for (const path of ["/themes/big-skies/page/1", "/themes/big-skies/page/9999"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
  }
});

/** Whether these cards carry the approved tag, as a subset of the ids (one query; tags span thousands of cards). */
async function approvedCardIds(slug: string, cardIds: string[]): Promise<Set<string>> {
  const db = admin();
  const { data } = await db
    .from("card_tags")
    .select("card_id, tags!inner(slug)")
    .eq("status", "approved")
    .eq("tags.slug", slug)
    .in("card_id", cardIds);
  return new Set((data ?? []).map((r) => r.card_id));
}

async function hasApprovedTag(cardId: string, slug: string): Promise<boolean> {
  return (await approvedCardIds(slug, [cardId])).has(cardId);
}

test("search finds cards by artwork tag", async ({ page }) => {
  const tag = await approvedTag();
  test.skip(!tag, "no approved artwork tags yet");
  // A popular tag matches more cards than one results page shows, so check that the results
  // include tagged cards rather than one particular card.
  await page.goto(`/search?q=${encodeURIComponent(tag!.name_en)}`);
  const results = page.getByRole("region", { name: "Search results" });
  await expect(results.locator('a[href^="/cards/"]').first()).toBeVisible();
  const hrefs = await results
    .locator('a[href^="/cards/"]')
    .evaluateAll((links) =>
      links.map((a) => decodeURIComponent(a.getAttribute("href")!.slice("/cards/".length))),
    );
  expect((await approvedCardIds(tag!.slug, hrefs)).size).toBeGreaterThan(0);
});

test("card page links its artwork tags", async ({ page }) => {
  const tag = await approvedTag();
  test.skip(!tag, "no approved artwork tags yet");
  await page.goto(`/cards/${encodeURIComponent(tag!.cardId)}`);
  const tags = page.getByRole("list", { name: "In the artwork" });
  await expect(tags.getByRole("link", { name: tag!.name_en })).toHaveAttribute("href", `/tags/${tag!.slug}`);
});

test.describe("admin", () => {
  let user: TestUser | undefined;
  test.afterEach(async () => deleteTestUser(user));

  test("is hidden from regular users", async ({ page }) => {
    user = await createTestUser();
    await signIn(page, user, "/collection");
    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
  });

  test("an admin can approve a pending tag suggestion", async ({ page }) => {
    const db = admin();
    const slug = `e2e-${randomUUID().slice(0, 8)}`;
    const { data: tag } = await db
      .from("tags")
      .insert({ slug, name_en: `E2E ${slug}` })
      .select("id")
      .single();
    await db
      .from("card_tags")
      // Dated first so it leads the review queue (oldest first), ahead of real pending suggestions.
      .insert({
        card_id: "sv03.5-001",
        tag_id: tag!.id,
        source: "ai",
        status: "pending",
        confidence: 0.6,
        created_at: "2000-01-01T00:00:00Z",
      });
    try {
      user = await createTestUser();
      await db.auth.admin.updateUserById(user.id, { app_metadata: { role: "admin" } });
      await enrollTotp(user); // admin pages need two-step verification
      await signIn(page, user, "/admin/review");

      // The innermost list item is the tag row (inside the card's list item).
      const row = page
        .getByRole("listitem")
        .filter({ hasText: `E2E ${slug}` })
        .last();
      await expect(row).toBeVisible();
      await row.getByRole("button", { name: "Approve" }).click();
      await expect(page.getByRole("listitem").filter({ hasText: `E2E ${slug}` })).toHaveCount(0);

      const { data } = await db.from("card_tags").select("status").eq("tag_id", tag!.id).single();
      expect(data?.status).toBe("approved");
    } finally {
      await db.from("tags").delete().eq("id", tag!.id);
    }
  });

  test("an admin can see the system status and refresh the cache", async ({ page }) => {
    user = await createTestUser();
    await admin().auth.admin.updateUserById(user.id, { app_metadata: { role: "admin" } });
    await enrollTotp(user);
    await signIn(page, user, "/admin/system");

    await expect(page.getByRole("heading", { level: 1, name: "System" })).toBeVisible();
    await expect(page.getByText("Last price update")).toBeVisible();

    await page.getByRole("button", { name: "Refresh the cache" }).click();
    await expect(page.getByRole("status")).toContainText("The cache was refreshed.");
    const refreshed = page.getByText("Last cache refresh").locator("xpath=following-sibling::dd[1]");
    await expect(refreshed).toContainText("(the button on this page)");

    await page.getByRole("link", { name: "Check for changes" }).click();
    await expect(page.getByText(/cards would change|No cards need changing/)).toBeVisible({
      timeout: 30_000,
    });
  });
});
