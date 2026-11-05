/* eslint-disable @next/next/no-img-element -- the backgrounds are our own static images */
import Link from "next/link";
import { CardHolo } from "@/components/cards/card-holo";
import { CardImage } from "@/components/cards/card-image";
import { ButtonLink } from "@/components/ui/button";
import { cardNumber } from "@/lib/catalog/display";
import { pickShowpieces } from "@/lib/catalog/effects";
import type { CardSummary } from "@/lib/catalog/queries";

/**
 * A wide banner: a title, a few lines and a button on the left, three of the showiest cards on
 * the right, over background art (faded on the text side) or a soft wash of colour. Used for each
 * theme on the Themes page and for the weekly theme and featured illustrator on the homepage.
 */
export function FeatureBanner({
  id,
  eyebrow,
  title,
  href,
  text,
  meta,
  action,
  cards,
  cardsLabel,
  background,
  tone = "var(--stage-glow-2)",
}: {
  id: string;
  /** A short label above the title, only where it says something the title doesn't. */
  eyebrow?: string;
  title: string;
  href: string;
  text?: string | null;
  meta?: string;
  action: string;
  cards: CardSummary[];
  cardsLabel: string;
  background?: string | null;
  /** The colour of the wash when there is no background art. */
  tone?: string;
}) {
  const hand = pickShowpieces(
    cards.filter((c) => c.imageBaseUrl),
    3,
  );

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
            // The art itself fades out (a mask), keeping the text side readable in both themes: on
            // wide screens it is invisible behind the text column and fades in beside it. A
            // covering layer instead would leave a hairline of the art along the rounded corner,
            // where the two layers' curved edges don't quite match.
            className="absolute inset-0 -z-10 h-full w-full [mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.1),rgb(0_0_0/0.4)_50%,rgb(0_0_0/0.9))] object-cover sm:[mask-image:linear-gradient(to_right,transparent_40%,rgb(0_0_0/0.3)_60%,black)]"
          />
        </>
      ) : (
        <div
          aria-hidden
          style={{ "--banner-tone": tone } as React.CSSProperties}
          className="absolute inset-0 -z-10 bg-[radial-gradient(70%_120%_at_100%_50%,var(--banner-tone),transparent_70%)]"
        />
      )}

      <div className="grid gap-6 p-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] sm:items-center sm:p-8 lg:px-12">
        <div>
          {eyebrow && <p className="mb-1 text-sm font-medium text-accent">{eyebrow}</p>}
          <h2 id={id} className="font-display text-3xl font-extrabold tracking-tight text-balance">
            <Link href={href} className="hover:text-accent">
              {title}
            </Link>
          </h2>
          {text && <p className="mt-2 line-clamp-3 max-w-md leading-relaxed text-text-muted">{text}</p>}
          {meta && <p className="mt-2 text-sm text-text-subtle">{meta}</p>}
          <ButtonLink href={href} variant="primary" className="mt-6">
            {action}
          </ButtonLink>
        </div>

        <ul
          aria-label={cardsLabel}
          className="grid max-w-sm grid-cols-3 gap-3 sm:max-w-none sm:gap-4 lg:w-full lg:max-w-lg lg:justify-self-end"
        >
          {hand.map((card, i) => (
            <li key={card.id} className={i === 1 ? "sm:-translate-y-2" : "sm:translate-y-1"}>
              <Link
                href={`/cards/${encodeURIComponent(card.id)}`}
                prefetch={false}
                className="block rounded-card shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-card-hover"
              >
                <CardHolo
                  profile={card.effectProfile}
                  setId={card.setId}
                  stage={card.stage}
                  rarityCode={card.rarityCode}
                  category={card.category}
                  cardId={card.id}
                  mode="tile"
                >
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
