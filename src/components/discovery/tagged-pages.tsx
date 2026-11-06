import Link from "next/link";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { Pagination } from "@/components/ui/pagination";
import { cardCount } from "@/lib/catalog/display";
import type { CardSummary } from "@/lib/catalog/queries";
import { CARDS_PER_PAGE, type CardPage, type TagSummary, type Theme } from "@/lib/discovery/queries";

/** "2" → 2 for the /page/[n] routes; page 1 has no such URL, so anything else is not a page. */
export function parsePageParam(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const page = Number(value);
  return page >= 2 ? page : null;
}

function pageLabel({ page, pageCount }: CardPage) {
  return pageCount > 1 ? `Page ${page} of ${pageCount}` : null;
}

/** Title suffix for later pages, so each page has its own title. */
export function pageTitle(title: string, page: number) {
  return page > 1 ? `${title} · Page ${page}` : title;
}

/** One page of an already loaded list of cards (an illustrator's, a Pokémon's); null past the end. */
export function pageOf(cards: CardSummary[], page: number): CardPage | null {
  const pageCount = Math.max(1, Math.ceil(cards.length / CARDS_PER_PAGE));
  if (page > pageCount) return null;
  const start = (page - 1) * CARDS_PER_PAGE;
  return { cards: cards.slice(start, start + CARDS_PER_PAGE), page, pageCount, total: cards.length };
}

export function CardsWithPager({
  data,
  basePath,
  empty,
}: {
  data: CardPage;
  basePath: string;
  empty: string;
}) {
  if (!data.cards.length) return <p className="mt-12 text-text-muted">{empty}</p>;
  return (
    <>
      <p className="mt-6 text-sm text-text-subtle">
        {cardCount(data.total)}
        {pageLabel(data) && <> · {pageLabel(data)}</>}
      </p>
      <div className="mt-8">
        <CardGrid cards={data.cards} priorityCount={6} />
      </div>
      <Pagination basePath={basePath} page={data.page} pageCount={data.pageCount} />
    </>
  );
}

export function ThemeView({ theme }: { theme: Theme & CardPage }) {
  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-sm text-text-subtle">
        <Link href="/themes" className="link">
          Themes
        </Link>
      </nav>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">{theme.title}</h1>
      {theme.description && <p className="mt-3 max-w-2xl text-lg text-text-muted">{theme.description}</p>}
      <CardsWithPager
        data={theme}
        basePath={`/themes/${theme.slug}`}
        empty="No cards have been tagged for this theme yet."
      />
    </PageContainer>
  );
}

export function TagView({ tag }: { tag: TagSummary & CardPage }) {
  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-sm text-text-subtle">
        <Link href="/themes" className="link">
          Themes
        </Link>{" "}
        / Tags
      </nav>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">{tag.nameEn}</h1>
      {tag.description && <p className="mt-3 text-lg text-text-muted">{tag.description}</p>}
      <CardsWithPager data={tag} basePath={`/tags/${tag.slug}`} empty="No cards have this tag yet." />
    </PageContainer>
  );
}
