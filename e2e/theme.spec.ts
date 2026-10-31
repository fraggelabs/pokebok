import { expect, test } from "@playwright/test";

const html = (page: import("@playwright/test").Page) => page.locator("html");

test.describe("theme", () => {
  test("follows the OS dark preference on first visit", async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: "dark" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await context.close();
  });

  test("toggle switches instantly and is remembered after reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(html(page)).toHaveAttribute("data-theme", "light");

    await page.getByTestId("theme-toggle").click();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");

    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
  });

  test("saved theme is applied before first paint (no flash)", async ({ page, context }) => {
    await context.addCookies([{ name: "theme", value: "dark", url: "http://localhost:3100" }]);
    await page.emulateMedia({ colorScheme: "light" });

    // Record the theme at the earliest moment the body exists, before any React code runs.
    await page.addInitScript(() => {
      new MutationObserver((_, observer) => {
        if (document.body) {
          (window as unknown as { firstTheme?: string }).firstTheme = document.documentElement.dataset.theme;
          observer.disconnect();
        }
      }).observe(document, { childList: true, subtree: true });
    });

    await page.goto("/");
    const firstTheme = await page.evaluate(() => (window as unknown as { firstTheme?: string }).firstTheme);
    expect(firstTheme).toBe("dark");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(18, 18, 20)");
  });

  test("theme persists across pages", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.getByTestId("theme-toggle").click();
    await page.goto("/sets");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
  });
});

test("main navigation reaches every section", async ({ page, isMobile }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
  for (const label of ["Explore", "Sets", "Illustrators"]) {
    await nav.getByRole("link", { name: label }).click();
    // Wait for the new page itself: under parallel load a heavy page (Illustrators) can take a
    // while, and the previous page's heading would otherwise still satisfy the check.
    await expect(page).toHaveURL(new RegExp(`/${label.toLowerCase()}$`), { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1, name: label })).toBeVisible();
    await expect(nav.getByRole("link", { name: label })).toHaveAttribute("aria-current", "page");
  }
  // The collection is personal: signed-out visitors are sent to sign in and come back afterwards.
  await nav.getByRole("link", { name: "Collection" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fcollection|\/auth\/sign-in\?next=\/collection/, {
    timeout: 15_000,
  });
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  if (isMobile) {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  }
});
