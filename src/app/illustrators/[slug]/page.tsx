import { cardCount } from "@/lib/catalog/display";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { getIllustrator, getIllustrators } from "@/lib/catalog/queries";

export async function generateStaticParams() {
  return (await getIllustrators()).slice(0, 24).map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({ params }: PageProps<"/illustrators/[slug]">): Promise<Metadata> {
  const illustrator = await getIllustrator(decodeURIComponent((await params).slug));
  return illustrator ? { title: illustrator.name } : {};
}

export default async function IllustratorPage({ params }: PageProps<"/illustrators/[slug]">) {
  const illustrator = await getIllustrator(decodeURIComponent((await params).slug));
  if (!illustrator) notFound();
  const withImages = illustrator.cards.filter((c) => c.imageBaseUrl).length;

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-sm text-text-subtle">
        <Link href="/illustrators" className="hover:text-text">
          Illustrators
        </Link>
      </nav>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">{illustrator.name}</h1>
      <p className="mt-3 text-text-muted">
        {cardCount(illustrator.cards.length, "Japanese")}
        {withImages < illustrator.cards.length && ` · ${withImages} with images`}
      </p>
      <div className="mt-12">
        <CardGrid cards={illustrator.cards} priorityCount={6} />
      </div>
    </PageContainer>
  );
}
