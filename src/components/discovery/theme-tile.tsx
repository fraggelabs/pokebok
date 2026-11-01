/* eslint-disable @next/next/no-img-element -- the backgrounds are our own static images */
import Link from "next/link";
import { CardHolo } from "@/components/cards/card-holo";
import { CardImage } from "@/components/cards/card-image";
import { ButtonLink } from "@/components/ui/button";
import { cardCount, cardNumber } from "@/lib/catalog/display";
import type { CardSummary } from "@/lib/catalog/queries";
import type { ThemeWithCards } from "@/lib/discovery/queries";

/**
 * Themes with background art in public/brand/themes/<slug>.webp, made for PokeBok. A theme
 * without one (say, a new theme added by an admin) gets a soft colour wash instead. Images are
 * about 3:1 (1536 x 512), main motif to the right; the left side sits under the text, faded out.
 */
const THEME_BACKGROUNDS = new Set([
  "autumn-leaves",
  "better-together",
  "big-skies",
  "city-lights",
  "cozy-pokemon",
  "golden-hour",
  "in-bloom",
  "into-the-woods",
  "mountain-air",
  "ocean-life",
  "rainy-days",
  "snack-time",
  "under-the-stars",
  "winter-wonderland",
]);

/**
 * A theme as a banner: title, description and a button on the left, three of its showiest cards
 * on the right, over the theme's own background art.
 */
export function ThemeTile({ theme, cards }: { theme: ThemeWithCards; cards: CardSummary[] }) {
  const background = THEME_BACKGROUNDS.has(theme.slug) ? `/brand/themes/${theme.slug}.webp` : null;
  const hand = cards.filter((c) => c.imageBaseUrl).slice(0, 3);
  const id = `theme-${theme.slug}`;

  return (
    <section
      aria-labelledby={id}
      className="noise relative overflow-hidden rounded-3xl border border-panel-edge bg-panel shadow-panel"
    >
      {background ? (
        <>
          <img
            src={background}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 -z-10 h-full w-full object-cover"
          />
          {/* Keeps the text side readable over any artwork, in both themes. */}
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-gradient-to-b from-panel/90 via-panel/60 to-panel/10 sm:bg-gradient-to-r sm:from-panel sm:via-panel/75 sm:to-transparent"
          />
        </>
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(70%_120%_at_100%_50%,var(--stage-glow-2),transparent_70%)]"
        />
      )}

      <div className="grid gap-6 p-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] sm:items-center sm:p-8 lg:px-12">
        <div>
          <h2 id={id} className="font-display text-3xl font-extrabold tracking-tight text-balance">
            <Link href={`/themes/${theme.slug}`} className="hover:text-accent">
              {theme.title}
            </Link>
          </h2>
          {theme.description && (
            <p className="mt-2 line-clamp-3 max-w-sm leading-relaxed text-text-muted">{theme.description}</p>
          )}
          <p className="mt-2 text-sm text-text-subtle">{cardCount(theme.cardCount)}</p>
          <ButtonLink href={`/themes/${theme.slug}`} variant="primary" className="mt-6">
            Explore the theme
          </ButtonLink>
        </div>

        <ul
          aria-label={`${theme.title} cards`}
          className="grid max-w-sm grid-cols-3 gap-3 sm:max-w-none sm:gap-4 lg:w-full lg:max-w-lg lg:justify-self-end"
        >
          {hand.map((card, i) => (
            <li key={card.id} className={i === 1 ? "sm:-translate-y-2" : "sm:translate-y-1"}>
              <Link
                href={`/cards/${encodeURIComponent(card.id)}`}
                prefetch={false}
                className="block rounded-card shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-card-hover"
              >
                <CardHolo profile={card.effectProfile} setId={card.setId} mode="tile">
                  <CardImage
                    baseUrl={card.imageBaseUrl}
                    alt={`${card.nameEn} (${cardNumber(card)})`}
                    name={card.nameEn}
                    sizes="160px"
                  />
                </CardHolo>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
