export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto max-w-7xl px-4 py-10 text-xs leading-relaxed text-text-subtle sm:px-6 lg:px-8">
        <p>
          Pokébok is an unofficial, non-commercial fan site. Pokémon and all related names, card images and
          artwork are trademarks and © of Nintendo, Creatures Inc., GAME FREAK inc. and The Pokémon Company.
          This site is not affiliated with or endorsed by them.
        </p>
        <p className="mt-3">
          Card data and images:{" "}
          <a href="https://tcgdex.dev/" className="underline underline-offset-2 hover:text-text">
            TCGdex
          </a>{" "}
          (MIT). Pokémon names:{" "}
          <a href="https://pokeapi.co/" className="underline underline-offset-2 hover:text-text">
            PokéAPI
          </a>
          . Set name translations:{" "}
          <a
            href="https://bulbapedia.bulbagarden.net/wiki/List_of_Japanese_Pok%C3%A9mon_Trading_Card_Game_expansions"
            className="underline underline-offset-2 hover:text-text"
          >
            Bulbapedia
          </a>{" "}
          (CC BY-NC-SA 2.5).
        </p>
      </div>
    </footer>
  );
}
