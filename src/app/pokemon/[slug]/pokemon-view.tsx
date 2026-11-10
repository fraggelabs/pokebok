import { notFound } from "next/navigation";
import { PageContainer } from "@/components/layout/page-intro";
import { DetailTop } from "@/components/layout/detail-top";
import { CardsWithPager, pageOf } from "@/components/discovery/tagged-pages";
import { Fact } from "@/components/ui/fact";
import { formatMeasure, getPokemonFacts, type PokemonFacts } from "@/lib/catalog/pokemon-facts";
import { describePokemon } from "@/lib/catalog/pokemon-profile";
import { getPokemon, getPokemonProfile } from "@/lib/catalog/queries";

/** Built ahead at deploy (with their second page); the rest render on first visit. */
export const POPULAR_POKEMON = ["pikachu", "charizard", "eevee"];

/**
 * A Pokémon's cards a page at a time (page 1 at /pokemon/[slug], later pages at
 * /pokemon/[slug]/page/[n]). The first page opens with its facts (docs/decisions.md 036): plain
 * facts from PokéAPI and a summary of its cards from our own catalog; later pages show the name only.
 */
export async function PokemonView({ slug, page }: { slug: string; page: number }) {
  const pokemon = await getPokemon(slug);
  if (!pokemon) notFound();
  const data = pageOf(
    pokemon.cards.filter((c) => c.imageBaseUrl),
    page,
  );
  if (!data) notFound();
  const facts = page === 1 ? getPokemonFacts(pokemon.dexId) : null;
  const summary = page === 1 ? describePokemon(pokemon.nameEn, await getPokemonProfile(pokemon.dexId)) : null;

  return (
    <PageContainer>
      <DetailTop
        id="pokemon-title"
        eyebrow={`#${String(pokemon.dexId).padStart(4, "0")}`}
        title={pokemon.nameEn}
      >
        {facts && <PokemonFactGrid facts={facts} />}
        {summary && <p>{summary}</p>}
        {facts && (
          <p className="text-xs text-text-subtle">
            Facts from{" "}
            <a href="https://pokeapi.co/" className="link">
              PokéAPI
            </a>
            .
          </p>
        )}
      </DetailTop>
      <CardsWithPager
        data={data}
        basePath={`/pokemon/${slug}`}
        empty={`No cards with images of ${pokemon.nameEn} yet.`}
      />
    </PageContainer>
  );
}

/** Only the facts PokéAPI has: a missing one is left out rather than shown as unknown. */
function PokemonFactGrid({ facts }: { facts: PokemonFacts }) {
  const status = facts.mythical ? "Mythical" : facts.legendary ? "Legendary" : null;
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {facts.types.length > 0 && (
        <Fact label={facts.types.length === 1 ? "Type" : "Types"}>{facts.types.join(" / ")}</Fact>
      )}
      {facts.category && <Fact label="Category">{facts.category}</Fact>}
      {facts.generation && <Fact label="Generation">{facts.generation}</Fact>}
      {facts.heightM !== null && <Fact label="Height">{formatMeasure(facts.heightM, "m")}</Fact>}
      {facts.weightKg !== null && <Fact label="Weight">{formatMeasure(facts.weightKg, "kg")}</Fact>}
      {status && <Fact label="Status">{status}</Fact>}
    </dl>
  );
}
