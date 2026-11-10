import Link from "next/link";

const link = "link";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto max-w-7xl px-4 py-10 text-xs leading-relaxed text-text-subtle sm:px-6 lg:px-8">
        <nav aria-label="Legal" className="mb-4 flex gap-5 text-sm">
          <Link href="/legal/terms" className={link}>
            Terms of Service
          </Link>
          <Link href="/legal/privacy" className={link}>
            Privacy Policy
          </Link>
        </nav>
        <p>
          PokeBok is an unofficial, non-commercial fan site. Pokémon and all related names, card images and
          artwork are trademarks and © of Nintendo, Creatures Inc., GAME FREAK inc. and The Pokémon Company.
          This site is not affiliated with or endorsed by them.
        </p>
        <p className="mt-3">
          Card data and images:{" "}
          <a href="https://tcgdex.dev/" className={link}>
            TCGdex
          </a>{" "}
          (MIT). Two set logos: Pokémon TCG API. Estimated values: Cardmarket price trends via TCGdex (not
          affiliated with Cardmarket). Pokémon names and facts:{" "}
          <a href="https://pokeapi.co/" className={link}>
            PokéAPI
          </a>
          . Illustrator biographies:{" "}
          <a href="https://bulbapedia.bulbagarden.net/" className={link}>
            Bulbapedia
          </a>{" "}
          (CC BY-NC-SA 2.5).
        </p>
      </div>
    </footer>
  );
}
