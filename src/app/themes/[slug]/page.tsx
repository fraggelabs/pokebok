import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { getTheme, getThemes } from "@/lib/discovery/queries";

export async function generateStaticParams() {
  return (await getThemes()).map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/themes/[slug]">): Promise<Metadata> {
  const theme = await getTheme((await params).slug);
  return theme ? { title: theme.title, description: theme.description ?? undefined } : {};
}

export default async function ThemePage({ params }: PageProps<"/themes/[slug]">) {
  const theme = await getTheme((await params).slug);
  if (!theme) notFound();

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-sm text-text-subtle">
        <Link href="/themes" className="hover:text-text">
          Themes
        </Link>
      </nav>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">{theme.title}</h1>
      {theme.description && <p className="mt-3 max-w-2xl text-lg text-text-muted">{theme.description}</p>}
      <div className="mt-12">
        {theme.cards.length ? (
          <CardGrid cards={theme.cards} priorityCount={6} />
        ) : (
          <p className="text-text-muted">No cards have been tagged for this theme yet.</p>
        )}
      </div>
    </PageContainer>
  );
}
