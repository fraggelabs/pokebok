import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { cardCount } from "@/lib/catalog/display";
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
  const cards = pokemon.cards.filter((c) => c.imageBaseUrl);

  return (
    <PageContainer>
      <p className="font-mono text-sm text-text-subtle">#{String(pokemon.dexId).padStart(4, "0")}</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">{pokemon.nameEn}</h1>
      <p className="mt-3 text-text-muted">{cardCount(cards.length)}</p>
      <div className="mt-12">
        <CardGrid cards={cards} priorityCount={6} />
      </div>
    </PageContainer>
  );
}
