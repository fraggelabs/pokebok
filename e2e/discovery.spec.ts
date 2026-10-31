import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { createTestUser, deleteTestUser, signIn, type TestUser } from "./helpers/test-user";

test("homepage shows this week's theme and a featured illustrator", async ({ page }) => {
  await page.goto("/");
  const theme = page.getByRole("region", { name: /./ }).filter({ hasText: "This week's theme" });
  await expect(theme).toBeVisible();
  await expect(theme.locator('a[href^="/cards/"]').first()).toBeVisible();
  await expect(page.getByText("Featured illustrator")).toBeVisible();
  await expect(page.getByRole("link", { name: /^See all \d+ cards$/ })).toBeVisible();
});

test("themes page lists themes and tags", async ({ page }) => {
  await page.goto("/themes");
  await expect(page.getByRole("link", { name: /Winter Wonderland/ })).toBeVisible();
  await page.getByRole("link", { name: /^Winter \d+$/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Winter" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Glaceon VSTAR/ })).toBeVisible();
});

test("search finds cards by artwork tag", async ({ page }) => {
  await page.goto("/explore?q=winter");
  await expect(page.getByRole("link", { name: /Glaceon VSTAR/ })).toBeVisible();
});

test("card page links its artwork tags", async ({ page }) => {
  await page.goto("/cards/S12a-217");
  const tags = page.getByRole("list", { name: "Artwork tags" });
  await expect(tags.getByRole("link", { name: "Winter" })).toHaveAttribute("href", "/tags/winter");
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
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    const slug = `e2e-${randomUUID().slice(0, 8)}`;
    const { data: tag } = await db
      .from("tags")
      .insert({ slug, name_en: `E2E ${slug}` })
      .select("id")
      .single();
    await db
      .from("card_tags")
      .insert({ card_id: "SV2a-001", tag_id: tag!.id, source: "ai", status: "pending", confidence: 0.6 });
    try {
      user = await createTestUser();
      await db.auth.admin.updateUserById(user.id, { app_metadata: { role: "admin" } });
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
});
