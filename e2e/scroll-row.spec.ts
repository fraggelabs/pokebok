import { expect, test } from "@playwright/test";

// Sideways card rows: arrow buttons and mouse dragging (touch scrolls natively).

const row = (page: import("@playwright/test").Page) => page.getByRole("list", { name: /^More cards by/ });

test("arrows page through a card row and hide at the ends", async ({ page, isMobile }) => {
  test.skip(isMobile, "arrows are for mouse pointers");
  await page.goto("/cards/sv03.5-199");
  const list = row(page);
  await list.scrollIntoViewIfNeeded();
  const left = page.getByRole("button", { name: "Scroll left" }).last();
  const right = page.getByRole("button", { name: "Scroll right" }).last();
  await expect(left).toBeDisabled();
  await expect(right).toBeEnabled();

  await right.click();
  await expect.poll(() => list.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
  await expect(left).toBeEnabled();
});

test("a mouse drag scrolls the row without opening a card", async ({ page, isMobile }) => {
  test.skip(isMobile, "mouse only");
  await page.goto("/cards/sv03.5-199");
  const list = row(page);
  await list.scrollIntoViewIfNeeded();
  const box = (await list.boundingBox())!;
  const y = box.y + box.height * 0.4;

  await page.mouse.move(box.x + box.width * 0.7, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, y, { steps: 10 });
  await page.mouse.up();

  await expect(page).toHaveURL(/\/cards\/sv03\.5-199$/);
  await expect.poll(() => list.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
});

test("a plain click on a card in a row still opens it", async ({ page, isMobile }) => {
  test.skip(isMobile, "mouse only");
  await page.goto("/cards/sv03.5-199");
  const first = row(page).locator('a[href^="/cards/"]').first();
  const href = await first.getAttribute("href");
  await first.click();
  await expect(page).toHaveURL(new RegExp(`${href!.replace(/[.]/g, "\\.")}$`));
});
