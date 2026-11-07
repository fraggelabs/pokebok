import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageOf, pageTitle, parsePageParam } from "@/components/discovery/tagged-pages";
import { getPokemon } from "@/lib/catalog/queries";
import { POPULAR_POKEMON, PokemonView } from "../../pokemon-view";

// Page 2 of the most collected Pokémon is built ahead; later pages render on first visit.
export async function generateStaticParams() {
  return POPULAR_POKEMON.map((slug) => ({ slug, n: "2" }));
}

export async function generateMetadata({ params }: PageProps<"/pokemon/[slug]/page/[n]">): Promise<Metadata> {
  const { slug, n } = await params;
  const page = parsePageParam(n);
  const pokemon = page ? await getPokemon(slug) : null;
  if (
    !pokemon ||
    !page ||
    !pageOf(
      pokemon.cards.filter((c) => c.imageBaseUrl),
      page,
    )
  )
    return {};
  return { title: pageTitle(`${pokemon.nameEn} cards`, page) };
}

export default async function PokemonPageN({ params }: PageProps<"/pokemon/[slug]/page/[n]">) {
  const { slug, n } = await params;
  const page = parsePageParam(n);
  if (!page) notFound();
  return <PokemonView slug={slug} page={page} />;
}
