import { cardCount } from "@/lib/catalog/display";
import type { Metadata } from "next";
import Link from "next/link";
import { CardImage } from "@/components/cards/card-image";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { getTags, getThemes } from "@/lib/discovery/queries";

export const metadata: Metadata = { title: "Themes" };

export default async function ThemesPage() {
  const [themes, tags] = await Promise.all([getThemes(), getTags()]);
  const withCards = themes.filter((t) => t.cards.length > 0);

  return (
    <PageContainer>
      <PageIntro title="Themes">
        Cards grouped by what their artwork shows — rain, starry nights, cozy corners.
      </PageIntro>

      <ul className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {withCards.map((theme) => (
          <li key={theme.slug}>
            <Link href={`/themes/${theme.slug}`} className="group block">
              <div className="flex gap-3">
                {theme.cards.slice(0, 3).map((card) => (
                  <div key={card.id} className="w-1/3 transition duration-300 group-hover:-translate-y-1">
                    <CardImage baseUrl={card.imageBaseUrl} alt="" nameJa={card.nameJa} sizes="140px" />
                  </div>
                ))}
              </div>
              <p className="mt-4 text-lg font-medium group-hover:text-accent">{theme.title}</p>
              <p className="mt-1 text-sm text-text-muted">{cardCount(theme.cards.length)}</p>
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="all-tags" className="mt-20">
        <h2 id="all-tags" className="text-xl font-semibold tracking-tight">
          Artwork tags
        </h2>
        <ul className="mt-6 flex flex-wrap gap-2">
          {tags
            .filter((t) => t.count > 0)
            .map((tag) => (
              <li key={tag.slug}>
                <Link
                  href={`/tags/${tag.slug}`}
                  className="inline-block rounded-full border border-border px-3.5 py-1.5 text-sm hover:border-accent hover:text-accent"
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
