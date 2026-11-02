import Link from "next/link";
import { CardImage } from "@/components/cards/card-image";
import { cardCount } from "@/lib/catalog/display";
import type { CardSummary } from "@/lib/catalog/queries";

type Artist = { name: string; slug: string; imageCount: number };

const href = (slug: string) => `/illustrators/${encodeURIComponent(slug)}`;

// Each of the most prolific gets a colour of its own, faintly, like the series on the Sets page.
const TONES = ["#8b7cff", "#2dd4bf", "#ffcb45", "#fb7185", "#38bdf8", "#a3e635"];

/**
 * One of the most prolific illustrators: a large tile with three of their showiest cards fanned
 * out, which spread a little further on hover. The cards are decorative; the name is the link.
 */
export function ProlificTile({
  artist,
  cards,
  index,
}: {
  artist: Artist;
  cards: CardSummary[];
  index: number;
}) {
  // The showiest card (first) in the middle and on top, the others tilted out to the sides.
  const placed = cards.length === 3 ? [cards[1], cards[0], cards[2]] : cards;
  return (
    <li className="min-w-0">
      <Link
        href={href(artist.slug)}
        style={
          {
            "--tile-tone": `color-mix(in srgb, ${TONES[index % TONES.length]} 22%, transparent)`,
          } as React.CSSProperties
        }
        className="group noise block h-full overflow-hidden rounded-3xl border border-panel-edge bg-panel bg-[radial-gradient(90%_70%_at_50%_0%,var(--tile-tone),transparent_70%),linear-gradient(var(--panel),var(--panel))] p-5 shadow-panel transition duration-300 hover:-translate-y-1 hover:shadow-card-hover sm:p-6"
      >
        <div aria-hidden className="relative mx-auto h-44 sm:h-52">
          {placed.map((card, i) => {
            const side = i - (placed.length - 1) / 2;
            return (
              <div
                key={card.id}
                style={{ "--side": side, zIndex: side === 0 ? 2 : 1 } as React.CSSProperties}
                className="absolute bottom-0 left-1/2 w-[36%] origin-bottom [transform:translateX(calc(-50%+var(--side)*58%))_rotate(calc(var(--side)*9deg))] transition-transform duration-500 ease-out group-hover:[transform:translateX(calc(-50%+var(--side)*70%))_rotate(calc(var(--side)*13deg))_translateY(-4px)]"
              >
                <div className="rounded-card shadow-card">
                  <CardImage baseUrl={card.imageBaseUrl} alt="" name={card.nameEn} sizes="140px" />
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-6 truncate font-display text-2xl font-extrabold tracking-tight group-hover:text-accent">
          {artist.name}
        </p>
        <p className="mt-1 text-sm text-text-muted">{cardCount(artist.imageCount)}</p>
      </Link>
    </li>
  );
}

/** An illustrator with 100 cards or more: a smaller tile with one of their showiest cards. */
export function ArtistTile({ artist, card }: { artist: Artist; card: CardSummary | undefined }) {
  return (
    <li className="min-w-0">
      <Link
        href={href(artist.slug)}
        className="group flex h-full items-center gap-4 rounded-2xl border border-panel-edge bg-panel p-3 pr-4 shadow-card transition duration-300 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-card-hover"
      >
        <div aria-hidden className="w-14 shrink-0 transition-transform duration-300 group-hover:-rotate-3">
          {card && <CardImage baseUrl={card.imageBaseUrl} alt="" name={card.nameEn} sizes="56px" />}
        </div>
        <div className="min-w-0">
          <p className="truncate font-semibold group-hover:text-accent">{artist.name}</p>
          <p className="text-sm text-text-muted">{cardCount(artist.imageCount)}</p>
        </div>
      </Link>
    </li>
  );
}
