import { cardCount } from "@/lib/catalog/display";
import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { getIllustrators } from "@/lib/catalog/queries";

export const metadata: Metadata = { title: "Illustrators" };

export default async function IllustratorsPage() {
  const illustrators = (await getIllustrators()).filter((i) => i.imageCount > 0);

  return (
    <PageContainer>
      <PageIntro title="Illustrators">Discover the artists behind the cards.</PageIntro>
      <ul className="mt-12 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {illustrators.map((i) => (
          <li key={i.slug}>
            <Link
              href={`/illustrators/${encodeURIComponent(i.slug)}`}
              className="flex items-baseline justify-between gap-3 border-b border-border py-3 transition-colors hover:text-accent"
            >
              <span className="truncate">{i.name}</span>
              <span className="shrink-0 text-xs text-text-subtle">{cardCount(i.imageCount)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </PageContainer>
  );
}
