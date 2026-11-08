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
  const stage = page.getByRole("region", { name: "Charizard ex" });
  await expect(stage.getByText("Special Illustration Rare")).toBeVisible();
  await expect(stage.getByText("199/165")).toBeVisible();
  await expect(stage.getByRole("link", { name: "151" })).toHaveAttribute("href", "/sets/sv03.5");
  const details = page.getByRole("region", { name: "Details" });
  await expect(details.getByText("September 22, 2023")).toBeVisible();
  await expect(details.getByRole("link", { name: "miki kudo" })).toHaveAttribute(
    "href",
    "/illustrators/miki-kudo",
  );
  const image = page.getByRole("img", { name: "Charizard ex, 151 199/165" });
  await expect(image).toHaveAttribute("src", "https://assets.tcgdex.net/en/sv/sv03.5/199/high.webp");
});

test("cards without an image are left out of a set, with a note", async ({ page }) => {
  // Aquapolis: TCGdex has images for most but not all of its cards.
  await page.goto("/sets/ecard2");
  await expect(page.getByText(/cards? (is|are) not shown because our data source has no/)).toBeVisible();
  await expect(page.getByRole("img", { name: /image not yet available/ })).toHaveCount(0);
});

test("search works with names, set numbers and typos", async ({ page }) => {
  for (const query of ["Charizard ex", "151 199", "charzard"]) {
    await page.goto(`/search?q=${encodeURIComponent(query)}`);
    const results = page.getByRole("region", { name: "Search results" });
    await expect(results.getByRole("link", { name: /Charizard ex/ }).first()).toBeVisible();
  }
});

test("the homepage search form submits a query", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Search results" })).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search cards" }).fill("Iono");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/\/search\?q=Iono/);
  const results = page.getByRole("region", { name: "Search results" });
  await expect(results.getByRole("link", { name: /Iono/ }).first()).toBeVisible();
});

test("the header's search button searches from any page", async ({ page }) => {
  await page.goto("/sets");
  const toggle = page.getByRole("button", { name: "Search cards" });
  await toggle.click();
  const box = page.locator("#header-q");
  await expect(box).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await expect(toggle).toBeFocused();

  await toggle.click();
  await box.fill("Iono");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=Iono/);
  await expect(box).toHaveCount(0);
  const results = page.getByRole("region", { name: "Search results" });
  await expect(results.getByRole("link", { name: /Iono/ }).first()).toBeVisible();
});

test("old Explore and homepage search links land on the search page", async ({ page }) => {
  await page.goto("/explore?q=pikachu");
  await expect(page).toHaveURL(/\/search\?q=pikachu$/);
  await expect(page.getByRole("searchbox", { name: "Search cards" })).toHaveValue("pikachu");
  const results = page.getByRole("region", { name: "Search results" });
  await expect(results.getByRole("link", { name: /Pikachu/ }).first()).toBeVisible();

  await page.goto("/?q=eevee");
  await expect(page).toHaveURL(/\/search\?q=eevee$/);
  await expect(page.getByRole("searchbox", { name: "Search cards" })).toHaveValue("eevee");
});

test("narrow phones never scroll sideways", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  // The illustrator list once grew to its longest name; the header must fit as well.
  for (const path of ["/illustrators", "/", "/sets", "/themes"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBe(0);
  }
});

test("the illustrators page highlights the most prolific, in three sizes", async ({ page }) => {
  await page.goto("/illustrators");
  const prolific = page.getByRole("region", { name: "Most prolific" }).getByRole("listitem");
  await expect(prolific).toHaveCount(6);
  await expect(prolific.first()).toContainText(/[0-9,]+ cards/);
  await expect(page.getByRole("region", { name: "100+ cards" }).getByRole("listitem").first()).toBeVisible();
  await page
    .getByRole("navigation", { name: "Jump to letter" })
    .getByRole("link", { name: "M", exact: true })
    .click();
  await expect(page).toHaveURL(/#letter-M$/);
});

test("the illustrator list filters as you type", async ({ page }) => {
  await page.goto("/illustrators");
  const links = page.locator('main a[href^="/illustrators/"]');
  const all = await links.count();
  expect(all).toBeGreaterThan(100);

  const filter = page.getByRole("searchbox", { name: "Find an illustrator" });
  await filter.fill("miki");
  await expect(page.getByRole("link", { name: /miki kudo/i })).toBeVisible();
  await expect.poll(() => links.count()).toBeLessThan(10);
  await expect(page.getByText(/of \d+ illustrators/)).toBeVisible();

  await filter.fill("KUDO MIKI"); // any order, any case
  await expect(page.getByRole("link", { name: /miki kudo/i })).toBeVisible();

  await filter.fill("zzzz");
  await expect(page.getByText(/No illustrator matches/)).toBeVisible();
  await filter.fill("");
  await expect.poll(() => links.count()).toBe(all);
});

test("set tiles show the set logo", async ({ page }) => {
  await page.goto("/sets");
  await expect(page.locator('a[href="/sets/sv03.5"] img')).toHaveAttribute(
    "src",
    "https://assets.tcgdex.net/en/sv/sv03.5/logo.webp",
  );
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
  for (const path of ["/", "/sets", "/sets/sv03.5", "/cards/sv03.5-199", "/search?q=pikachu"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, path).toBe(false);
  }
});
