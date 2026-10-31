import { expect, test } from "@playwright/test";

// These tests read the live development catalog (imported from TCGdex).

test("sets page lists sets by series and leaves out TCG Pocket", async ({ page }) => {
  await page.goto("/sets");
  await expect(page.getByRole("heading", { level: 2, name: "Scarlet & Violet" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^151\b/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Pokémon TCG Pocket/ })).toHaveCount(0);
});

test("set page shows its cards in number order", async ({ page }) => {
  await page.goto("/sets/sv03.5");
  await expect(page.getByRole("heading", { level: 1, name: "151" })).toBeVisible();
  const first = page.getByRole("link", { name: /Bulbasaur \(sv03\.5 001\)/ });
  await expect(first).toBeVisible();
  await expect(page.getByRole("img", { name: "Bulbasaur (sv03.5 001)" })).toHaveAttribute(
    "src",
    "https://assets.tcgdex.net/en/sv/sv03.5/001/low.webp",
  );
});

test("card page shows the card's details", async ({ page }) => {
  await page.goto("/cards/sv03.5-199");
  await expect(page.getByRole("heading", { level: 1, name: "Charizard ex" })).toBeVisible();
  await expect(page.getByText("Special Illustration Rare")).toBeVisible();
  await expect(page.getByText("199/165")).toBeVisible();
  await expect(page.getByRole("link", { name: "miki kudo" })).toHaveAttribute(
    "href",
    "/illustrators/miki-kudo",
  );
  const image = page.getByRole("img", { name: "Charizard ex, 151 199/165" });
  await expect(image).toHaveAttribute("src", "https://assets.tcgdex.net/en/sv/sv03.5/199/high.png");
});

test("cards without an image are left out of a set, with a note", async ({ page }) => {
  // Aquapolis: TCGdex has images for most but not all of its cards.
  await page.goto("/sets/ecard2");
  await expect(page.getByText(/cards? (is|are) not shown because our data source has no/)).toBeVisible();
  await expect(page.getByRole("img", { name: /image not yet available/ })).toHaveCount(0);
});

test("search works with names, set numbers and typos", async ({ page }) => {
  for (const query of ["Charizard ex", "151 199", "charzard"]) {
    await page.goto(`/explore?q=${encodeURIComponent(query)}`);
    await expect(page.getByRole("link", { name: /Charizard ex/ }).first()).toBeVisible();
  }
});

test("search form submits a query", async ({ page }) => {
  await page.goto("/explore");
  await page.getByRole("searchbox", { name: "Search cards" }).fill("Iono");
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
  for (const path of ["/", "/sets", "/sets/sv03.5", "/cards/sv03.5-199", "/explore?q=pikachu"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, path).toBe(false);
  }
});
