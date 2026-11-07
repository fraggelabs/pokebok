import type { Metadata } from "next";
import { getPokemon } from "@/lib/catalog/queries";
import { pokemonDescription } from "@/lib/seo";
import { POPULAR_POKEMON, PokemonView } from "./pokemon-view";

export async function generateStaticParams() {
  return POPULAR_POKEMON.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/pokemon/[slug]">): Promise<Metadata> {
  const pokemon = await getPokemon((await params).slug);
  return pokemon
    ? {
        title: `${pokemon.nameEn} cards`,
        description: pokemonDescription(
          pokemon.nameEn,
          pokemon.cards.filter((c) => c.imageBaseUrl),
        ),
      }
    : {};
}

export default async function PokemonPage({ params }: PageProps<"/pokemon/[slug]">) {
  return <PokemonView slug={(await params).slug} page={1} />;
}
