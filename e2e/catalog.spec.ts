import { expect, test } from "@playwright/test";

// These tests read the live development catalog (imported from TCGdex).

test("sets page lists Japanese sets with English names", async ({ page }) => {
  await page.goto("/sets");
  await expect(page.getByRole("link", { name: /Pokémon Card 151/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Images coming soon" })).toBeVisible();
});

test("set page shows its cards in number order", async ({ page }) => {
  await page.goto("/sets/SV2a");
  await expect(page.getByRole("heading", { level: 1, name: "Pokémon Card 151" })).toBeVisible();
  const first = page.getByRole("link", { name: /Bulbasaur \(SV2a 001\)/ });
  await expect(first).toBeVisible();
  await expect(page.getByRole("img", { name: "Bulbasaur (SV2a 001)" })).toHaveAttribute(
    "src",
    "https://assets.tcgdex.net/ja/SV/SV2a/001/low.webp",
  );
});

test("card page shows Japanese card details in English", async ({ page }) => {
  await page.goto("/cards/SV2a-201");
  await expect(page.getByRole("heading", { level: 1, name: "Charizard ex" })).toBeVisible();
  await expect(page.getByText("リザードンex").first()).toBeVisible();
  await expect(page.getByText("Special Illustration Rare")).toBeVisible();
  await expect(page.getByRole("link", { name: "miki kudo" })).toHaveAttribute(
    "href",
    "/illustrators/miki-kudo",
  );
  const image = page.getByRole("img", { name: /Charizard ex \(SV2a 201\), Japanese card/ });
  await expect(image).toHaveAttribute("src", "https://assets.tcgdex.net/ja/SV/SV2a/201/high.png");
});

test("cards without a Japanese image show a labeled placeholder", async ({ page }) => {
  await page.goto("/sets/SM1S");
  await expect(page.getByText("Original Japanese images for this set are not available yet.")).toBeVisible();
  await expect(page.getByRole("img", { name: /Japanese image not yet available/ }).first()).toBeVisible();
});

test("search works in English, Japanese and with typos", async ({ page }) => {
  for (const query of ["Charizard", "リザードン", "りざーどん", "charzard"]) {
    await page.goto(`/explore?q=${encodeURIComponent(query)}`);
    await expect(page.getByRole("link", { name: /Charizard ex/ }).first()).toBeVisible();
  }
});

test("search form submits a query", async ({ page }) => {
  await page.goto("/explore");
  await page.getByRole("searchbox", { name: "Search cards" }).fill("ナンジャモ");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=/);
  await expect(page.getByRole("link", { name: /Iono/ }).first()).toBeVisible();
});

// Pages with a loading state start streaming before the lookup finishes, so Next.js keeps
// status 200 and marks the page noindex (documented behavior of notFound() after streaming).
test("unknown set and card show the not-found page and are not indexed", async ({ page }) => {
  for (const path of ["/sets/NOPE", "/cards/NOPE-001"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  }
});

test("catalog pages do not scroll sideways on phones", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile only");
  for (const path of ["/", "/sets", "/sets/SV2a", "/cards/SV2a-201", "/explore?q=pikachu"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, path).toBe(false);
  }
});
