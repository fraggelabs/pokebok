import Link from "next/link";
import type { ReactNode } from "react";
import { SetCover } from "@/components/cards/set-tile";
import { FeatureCarousel, SectionHeader } from "@/components/discovery/sections";
import { ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { cardCount } from "@/lib/catalog/display";
import type { CardSummary } from "@/lib/catalog/queries";
import type { SetProgressRow } from "@/lib/collection/filters";
import type { CollectionValue } from "@/lib/collection/queries";

/**
 * The collection's front page: a small stage with the numbers, a glimpse of the album and of the
 * wishlist side by side (each opens its full list), and the sets closest to complete.
 */
export function CollectionOverview({
  owned,
  ownedCount,
  wishlist,
  wishlistCount,
  setCount,
  favorite,
  progress,
  value,
}: {
  owned: CardSummary[];
  ownedCount: number;
  wishlist: CardSummary[];
  wishlistCount: number;
  setCount: number;
  favorite: { name: string; slug: string; count: number } | null;
  progress: SetProgressRow[];
  value: CollectionValue;
}) {
  return (
    <div className="grid grid-cols-1 gap-6">
      <section
        aria-labelledby="collection-title"
        className="noise relative overflow-hidden rounded-[2rem] border border-[var(--stage-edge)] text-[var(--stage-text)] shadow-stage"
        style={{
          background:
            "radial-gradient(50% 90% at 85% 20%, var(--stage-glow-2), transparent 70%), radial-gradient(40% 70% at 60% 110%, var(--stage-glow), transparent 72%), var(--stage-base)",
        }}
      >
        <div className="grid items-end gap-8 px-6 py-8 sm:px-10 sm:py-10 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <h1
              id="collection-title"
              className="font-display text-4xl leading-none font-extrabold tracking-[-0.03em] sm:text-5xl"
            >
              Your collection
            </h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-pretty opacity-80">
              Every card you own and every card you&apos;re hunting for.
            </p>
            {favorite && (
              <p className="mt-3 text-sm opacity-80">
                Favorite illustrator:{" "}
                <Link href={`/illustrators/${favorite.slug}`} className="font-medium link">
                  {favorite.name}
                </Link>{" "}
                ({cardCount(favorite.count)})
              </p>
            )}
            {value && (
              <p className="mt-5 flex w-fit flex-wrap items-baseline gap-x-3 gap-y-1 rounded-2xl border border-panel-edge bg-panel/60 px-4 py-2.5">
                <span className="text-sm opacity-75">Estimated value</span>
                <strong className="font-display text-2xl font-extrabold tracking-tight tabular-nums">
                  {value.owned}
                </strong>
                <span className="text-sm opacity-75">
                  {value.wishlist ? `wishlist ${value.wishlist}, ` : ""}from Cardmarket price trends
                </span>
              </p>
            )}
          </div>
          <dl className="grid grid-cols-3 gap-2 sm:gap-3">
            <Stat label={ownedCount === 1 ? "card" : "cards"} value={ownedCount} />
            <Stat label={setCount === 1 ? "set" : "sets"} value={setCount} />
            <Stat label="wanted" value={wishlistCount} />
          </dl>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <PreviewPanel
          id="collection-preview"
          title="Collection"
          count={ownedCount}
          text="Recently added to your album."
          tone="var(--stage-glow-2)"
          cards={owned}
          href="/collection/album"
          action="Open your collection"
          empty={
            <EmptyNote title="Your album is empty.">
              Open any card and choose “Add to collection” to start your album.
            </EmptyNote>
          }
        />
        <PreviewPanel
          id="wishlist-preview"
          title="Wishlist"
          count={wishlistCount}
          text="The cards you're hunting for."
          tone="var(--stage-glow)"
          cards={wishlist}
          href="/collection/wishlist"
          action="Open your wishlist"
          empty={
            <EmptyNote title="Your wishlist is empty.">
              Open any card you don&apos;t own yet and choose “Add to wishlist”.
            </EmptyNote>
          }
        />
      </div>

      {progress.length > 0 && (
        <Panel aria-labelledby="set-progress">
          <SectionHeader id="set-progress" title="Closest to complete" href="/sets" linkLabel="All sets" />
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {progress.map((p) => (
              <li key={p.setId}>
                <SetProgressTile row={p} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    // The term comes first in the markup (as a list of definitions requires) but sits below the number.
    <div className="flex min-w-24 flex-col-reverse rounded-2xl border border-panel-edge bg-panel/60 px-4 py-3 text-center backdrop-blur-sm">
      <dt className="text-sm opacity-75">{label}</dt>
      <dd className="font-display text-3xl font-extrabold tracking-tight tabular-nums">
        {value.toLocaleString("en")}
      </dd>
    </div>
  );
}

/** A glimpse of the album or the wishlist; the two sit side by side at the same height. */
function PreviewPanel({
  id,
  title,
  count,
  text,
  tone,
  cards,
  href,
  action,
  empty,
}: {
  id: string;
  title: string;
  count: number;
  text: string;
  tone: string;
  cards: CardSummary[];
  href: string;
  action: string;
  empty: ReactNode;
}) {
  return (
    <Panel aria-labelledby={id} tone={tone} className="flex h-full flex-col">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={id} className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          <Link href={href} className="hover:text-accent">
            {title}
          </Link>
        </h2>
        <p className="shrink-0 text-sm text-text-subtle">{cardCount(count)}</p>
      </div>
      {cards.length > 0 ? (
        <>
          <p className="mt-2 text-text-muted">{text}</p>
          <div className="mt-6">
            <FeatureCarousel cards={cards} label={`${title}, recently added`} bleed="panel" />
          </div>
          <div className="mt-auto pt-2">
            <ButtonLink href={href} variant="primary">
              {action}
            </ButtonLink>
          </div>
        </>
      ) : (
        <>
          {empty}
          <div className="mt-auto pt-6">
            <ButtonLink href="/#search" variant="secondary">
              Explore cards
            </ButtonLink>
          </div>
        </>
      )}
    </Panel>
  );
}

function EmptyNote({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-6 rounded-2xl border border-dashed border-border-strong px-5 py-8 text-center">
      <p className="text-lg font-medium">{title}</p>
      <p className="mx-auto mt-2 max-w-xs text-sm text-text-muted">{children}</p>
    </div>
  );
}

function SetProgressTile({ row }: { row: SetProgressRow }) {
  const percent = Math.min(100, Math.round((row.owned / (row.total || 1)) * 100));
  return (
    <Link
      href={`/sets/${encodeURIComponent(row.setId)}`}
      className="group flex items-center gap-4 rounded-2xl border border-border bg-surface-raised/70 p-3 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-card"
    >
      <SetCover
        set={{ id: row.setId, nameEn: row.name, logoUrl: row.logoUrl }}
        className="aspect-[16/10] w-24 shrink-0 !rounded-lg !p-2"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium group-hover:text-accent">{row.name}</span>
        <span className="mt-0.5 flex justify-between gap-2 text-sm text-text-subtle tabular-nums">
          <span>
            {row.owned} of {row.total}
          </span>
          <span>{percent}%</span>
        </span>
        <span className="mt-2 block h-2 overflow-hidden rounded-full bg-surface-sunken">
          <span
            className="block h-full rounded-full bg-gradient-to-r from-accent via-fuchsia-400 to-cta"
            style={{ width: `${Math.max(percent, 3)}%` }}
          />
        </span>
      </span>
    </Link>
  );
}
