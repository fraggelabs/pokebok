import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { getTag, getTags } from "@/lib/discovery/queries";

export async function generateStaticParams() {
  return (await getTags()).map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/tags/[slug]">): Promise<Metadata> {
  const tag = await getTag((await params).slug);
  return tag ? { title: `${tag.nameEn} artwork` } : {};
}

export default async function TagPage({ params }: PageProps<"/tags/[slug]">) {
  const tag = await getTag((await params).slug);
  if (!tag) notFound();

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-sm text-text-subtle">
        <Link href="/themes" className="hover:text-text">
          Themes
        </Link>{" "}
        / Tags
      </nav>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">{tag.nameEn}</h1>
      {tag.description && <p className="mt-3 text-lg text-text-muted">{tag.description}</p>}
      <div className="mt-12">
        {tag.cards.length ? (
          <CardGrid cards={tag.cards} priorityCount={6} />
        ) : (
          <p className="text-text-muted">No cards have this tag yet.</p>
        )}
      </div>
    </PageContainer>
  );
}
