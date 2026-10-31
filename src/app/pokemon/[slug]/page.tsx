import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { getPokemon } from "@/lib/catalog/queries";

export async function generateStaticParams() {
  return ["pikachu", "charizard", "eevee"].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/pokemon/[slug]">): Promise<Metadata> {
  const pokemon = await getPokemon((await params).slug);
  return pokemon ? { title: pokemon.nameEn } : {};
}

export default async function PokemonPage({ params }: PageProps<"/pokemon/[slug]">) {
  const pokemon = await getPokemon((await params).slug);
  if (!pokemon) notFound();

  return (
    <PageContainer>
      <p className="font-mono text-sm text-text-subtle">#{String(pokemon.dexId).padStart(4, "0")}</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">{pokemon.nameEn}</h1>
      <p lang="ja" className="mt-2 text-lg text-text-muted">
        {pokemon.nameJa}
      </p>
      <p className="mt-3 text-text-muted">{pokemon.cards.length} Japanese cards</p>
      <div className="mt-12">
        <CardGrid cards={pokemon.cards} priorityCount={6} />
      </div>
    </PageContainer>
  );
}
