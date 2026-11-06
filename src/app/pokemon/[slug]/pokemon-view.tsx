import { notFound } from "next/navigation";
import { PageContainer } from "@/components/layout/page-intro";
import { CardsWithPager, pageOf } from "@/components/discovery/tagged-pages";
import { getPokemon } from "@/lib/catalog/queries";

/** Built ahead at deploy (with their second page); the rest render on first visit. */
export const POPULAR_POKEMON = ["pikachu", "charizard", "eevee"];

/** A Pokémon's cards a page at a time (page 1 at /pokemon/[slug], later pages at /pokemon/[slug]/page/[n]). */
export async function PokemonView({ slug, page }: { slug: string; page: number }) {
  const pokemon = await getPokemon(slug);
  if (!pokemon) notFound();
  const data = pageOf(
    pokemon.cards.filter((c) => c.imageBaseUrl),
    page,
  );
  if (!data) notFound();

  return (
    <PageContainer>
      <p className="font-mono text-sm text-text-subtle">#{String(pokemon.dexId).padStart(4, "0")}</p>
      <h1 className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">{pokemon.nameEn}</h1>
      <CardsWithPager
        data={data}
        basePath={`/pokemon/${slug}`}
        empty={`No cards with images of ${pokemon.nameEn} yet.`}
      />
    </PageContainer>
  );
}
