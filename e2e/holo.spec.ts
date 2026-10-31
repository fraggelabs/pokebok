import { expect, test, type Locator } from "@playwright/test";

// Holographic effects. Reads CSS custom properties set by card-holo.tsx.

const vars = (holo: Locator) =>
  holo.evaluate((el) => ({
    o: Number(el.style.getPropertyValue("--o") || 0),
    rx: el.style.getPropertyValue("--rx"),
    ry: el.style.getPropertyValue("--ry"),
    active: el.dataset.active,
  }));

test("card page shows the foil for its finish and follows the pointer", async ({ page, isMobile }) => {
  test.skip(isMobile, "pointer hover");
  // Silver Tempest's gold Lugia VSTAR (TCGdex calls it "Secret Rare", like the rainbow cards).
  await page.goto("/cards/swsh12-211");
  const holo = page.locator(".holo").first();
  await expect(holo).toHaveAttribute("data-profile", "gold");
  await expect(page.getByText("Gold", { exact: true })).toBeVisible();

  // The opening sweep ends and the card comes to rest; nothing keeps animating.
  await expect.poll(async () => (await vars(holo)).active, { timeout: 5000 }).toBe("false");

  const box = (await holo.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2, { steps: 5 });
  await expect.poll(async () => (await vars(holo)).o).toBeGreaterThan(0.9);
  const tilted = await vars(holo);
  expect(parseFloat(tilted.rx)).toBeGreaterThan(0);
  expect(parseFloat(tilted.ry)).toBeLessThan(0);

  await page.mouse.move(5, 5);
  await expect.poll(async () => (await vars(holo)).o, { timeout: 5000 }).toBe(0);
});

test("reduced motion shows a still sheen without tilt", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/cards/swsh12-211");
  const holo = page.locator(".holo").first();
  await expect.poll(async () => (await vars(holo)).o).toBeCloseTo(0.45);
  const box = (await holo.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.move(box.x + box.width - 10, box.y + box.height - 10, { steps: 5 });
  const after = await vars(holo);
  expect(after.rx).toBe("0.00deg");
  expect(after.ry).toBe("0.00deg");
  expect(after.active).toBeUndefined();
});

test("cards printed both ways can switch to reverse holo", async ({ page }) => {
  await page.goto("/cards/sv03.5-001");
  const holo = page.locator(".holo").first();
  await expect(holo).toHaveAttribute("data-profile", "none");
  await page.getByRole("button", { name: "Reverse holo" }).click();
  await expect(holo).toHaveAttribute("data-profile", "reverse-holo");
  await expect(page.getByRole("button", { name: "Reverse holo" })).toHaveAttribute("aria-pressed", "true");
});

test("gallery tiles add light layers only on mouse hover", async ({ page, isMobile }) => {
  await page.goto("/sets/sv03.5");
  const tile = page.locator(".holo").first();
  await expect(tile).toBeVisible();
  await expect(page.locator(".holo__layer")).toHaveCount(0);
  // Touch never arms tiles, so scrolling a grid stays plain and cheap.
  test.skip(isMobile, "tiles have no touch effect");
  await tile.hover();
  await expect(tile.locator(".holo__layer")).toHaveCount(3);
});

test("touch keeps vertical page scrolling on the card", async ({ page }) => {
  await page.goto("/cards/sv03.5-006");
  const touchAction = await page
    .locator(".holo")
    .first()
    .evaluate((el) => getComputedStyle(el).touchAction);
  expect(touchAction).toBe("pan-y");
});

test("card rows can be swiped sideways on touch screens", async ({ page }) => {
  await page.goto("/sets/sv03.5");
  const touchAction = await page
    .locator('.holo[data-mode="tile"]')
    .first()
    .evaluate((el) => getComputedStyle(el).touchAction);
  expect(touchAction).toBe("auto");
});
