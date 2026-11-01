import { cardCount } from "@/lib/catalog/display";
import type { CardSummary } from "@/lib/catalog/queries";
import type { ThemeWithCards } from "@/lib/discovery/queries";
import { themeBackground } from "@/lib/discovery/theme-art";
import { FeatureBanner } from "./feature-banner";

/** A theme on the Themes page: a banner over the theme's own background art. */
export function ThemeTile({ theme, cards }: { theme: ThemeWithCards; cards: CardSummary[] }) {
  return (
    <FeatureBanner
      id={`theme-${theme.slug}`}
      title={theme.title}
      href={`/themes/${theme.slug}`}
      text={theme.description}
      meta={cardCount(theme.cardCount)}
      action="Explore the theme"
      cards={cards}
      cardsLabel={`${theme.title} cards`}
      background={themeBackground(theme.slug)}
    />
  );
}
