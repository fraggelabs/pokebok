import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { settled } from "./helpers/settled";

// Automated WCAG 2.1 AA checks (axe) on the main pages, in both themes.
// Automated checks find roughly a third of accessibility problems; manual keyboard and
// screen-reader passes are still needed.

const PAGES = [
  "/",
  "/sets",
  "/sets/sv03.5",
  "/cards/sv03.5-199",
  "/cards/sv03.5-001",
  "/search?q=pikachu",
  "/illustrators",
  "/illustrators/miki-kudo",
  "/pokemon/pikachu",
  "/themes",
  "/auth/sign-in",
  "/auth/sign-up",
  "/legal/privacy",
  "/legal/terms",
];

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    // Reduced motion keeps the page still (no holo sweep, no transitions) while axe measures contrast.
    test.use({ colorScheme: scheme, reducedMotion: "reduce" });

    for (const path of PAGES) {
      test(`${path} has no WCAG A/AA violations`, async ({ page, isMobile }) => {
        test.skip(isMobile, "layout-independent; desktop is enough");
        await page.goto(path);
        await settled(page);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          // "Bok" in the logo is true salmon on purpose: WCAG 1.4.3 sets no contrast minimum for
          // text that is part of a logo (docs/decisions.md 029). Everything else is checked.
          .exclude(".text-brand")
          .analyze();
        const summary = results.violations.map(
          (v) =>
            `${v.id} (${v.impact}): ${v.nodes
              .map((n) => n.target.join(" "))
              .slice(0, 3)
              .join(", ")}`,
        );
        expect(summary).toEqual([]);
      });
    }
  });
}
