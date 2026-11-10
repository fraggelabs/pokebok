import Link from "next/link";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { Pagination } from "@/components/ui/pagination";
import { cardCount } from "@/lib/catalog/display";
import type { CardSummary } from "@/lib/catalog/queries";
import { CARDS_PER_PAGE, type CardPage, type TagSummary, type Theme } from "@/lib/discovery/queries";
import { themeBackground } from "@/lib/discovery/theme-art";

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
  centered = false,
}: {
  data: CardPage;
  basePath: string;
  empty: string;
  /** Centre the count under a centred heading (tag pages). */
  centered?: boolean;
}) {
  const align = centered ? "text-center" : "";
  if (!data.cards.length) return <p className={`mt-12 text-text-muted ${align}`}>{empty}</p>;
  return (
    <>
      <p className={`mt-6 text-sm text-text-subtle ${align}`}>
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

/**
 * A theme's own art as a band at the top of its pages (every page, so paging stays in the theme),
 * whole and without text: it is the art you clicked on the Themes page. Raised like the page tops,
 * with a faint light top edge that shows in the dark theme. Title and text follow below it.
 */
function ThemeArt({ slug }: { slug: string }) {
  const src = themeBackground(slug);
  if (!src) return null;
  return (
    <div className="relative mt-4 aspect-[3/1] overflow-hidden rounded-corner border border-[var(--stage-edge)] shadow-stage after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[var(--art-edge)] after:content-[''] sm:aspect-[4/1] lg:aspect-[5/1]">
      {/* eslint-disable-next-line @next/next/no-img-element -- our own static image */}
      <img
        src={src}
        alt=""
        width={1536}
        height={512}
        fetchPriority="high"
        decoding="async"
        className="h-full w-full object-cover"
      />
    </div>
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
      <ThemeArt slug={theme.slug} />
      <h1 className="mt-8 text-4xl font-extrabold tracking-tight sm:text-5xl">{theme.title}</h1>
      {theme.description && <p className="mt-3 max-w-2xl text-lg text-text-muted">{theme.description}</p>}
      <CardsWithPager
        data={theme}
        basePath={`/themes/${theme.slug}`}
        empty="No cards have been tagged for this theme yet."
      />
    </PageContainer>
  );
}

/** Every card of the newest sets ("View all" from the homepage's latest cards), newest first. */
export function NewCardsView({ data }: { data: CardPage }) {
  return (
    <PageContainer>
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">New cards</h1>
      <p className="mt-3 max-w-2xl text-lg text-text-muted">
        Every card from the three newest sets, newest first.
      </p>
      <CardsWithPager data={data} basePath="/new" empty="No new cards right now." />
    </PageContainer>
  );
}

/**
 * A tag's cards. The heading is centred over the grid: a tag is a single word or two, which looked
 * lost at the left edge, and it needs no panel (docs/decisions.md 036).
 */
export function TagView({ tag }: { tag: TagSummary & CardPage }) {
  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-center text-sm text-text-subtle">
        <Link href="/themes" className="link">
          Themes
        </Link>{" "}
        / Tags
      </nav>
      <h1 className="mt-4 text-center text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
        {tag.nameEn}
      </h1>
      {tag.description && (
        <p className="mx-auto mt-3 max-w-2xl text-center text-lg text-pretty text-text-muted">
          {tag.description}
        </p>
      )}
      <CardsWithPager
        data={tag}
        basePath={`/tags/${tag.slug}`}
        empty="No cards have this tag yet."
        centered
      />
    </PageContainer>
  );
}
