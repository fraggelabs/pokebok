import type { Metadata } from "next";
import Link from "next/link";
import { ThemeTile } from "@/components/discovery/theme-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { PageTop } from "@/components/layout/page-top";
import { getTags, getThemeShowcases, getThemes } from "@/lib/discovery/queries";

export const metadata: Metadata = { title: "Themes" };

export default async function ThemesPage() {
  const [themes, tags] = await Promise.all([getThemes(), getTags()]);
  const withCards = themes.filter((t) => t.cards.length > 0);
  const showcases = await getThemeShowcases(withCards);

  return (
    <PageContainer>
      <PageTop
        id="themes-title"
        title="Themes"
        image={{
          src: "/brand/themes-top.webp",
          dark: "/brand/themes-top-dark.webp",
          width: 2172,
          height: 724,
        }}
      >
        Cards grouped by what their artwork shows — rain, starry nights, cozy corners.
      </PageTop>

      <div className="mt-12 grid gap-6">
        {withCards.map((theme) => (
          <ThemeTile key={theme.slug} theme={theme} cards={showcases.get(theme.slug) ?? theme.cards} />
        ))}
      </div>

      <section aria-labelledby="all-tags" className="mt-20">
        <h2 id="all-tags" className="text-xl font-extrabold tracking-tight">
          Artwork tags
        </h2>
        <ul className="mt-6 flex flex-wrap gap-2">
          {tags
            .filter((t) => t.count > 0)
            .map((tag) => (
              <li key={tag.slug}>
                <Link
                  href={`/tags/${tag.slug}`}
                  className="inline-block rounded-corner border border-border px-3.5 py-1.5 font-control text-[0.9rem] font-semibold hover:border-accent hover:text-accent"
                >
                  {tag.nameEn} <span className="text-text-subtle">{tag.count}</span>
                </Link>
              </li>
            ))}
        </ul>
      </section>
    </PageContainer>
  );
}
