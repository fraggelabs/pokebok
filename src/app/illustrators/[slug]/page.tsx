import { cardCount } from "@/lib/catalog/display";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardGrid } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { describeIllustrator } from "@/lib/catalog/illustrator-profile";
import { getIllustrator, getIllustratorProfile, getIllustrators } from "@/lib/catalog/queries";

export async function generateStaticParams() {
  return (await getIllustrators()).slice(0, 24).map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({ params }: PageProps<"/illustrators/[slug]">): Promise<Metadata> {
  const slug = decodeURIComponent((await params).slug);
  const [illustrator, profile] = await Promise.all([getIllustrator(slug), getIllustratorProfile(slug)]);
  if (!illustrator) return {};
  const description = profile?.bio ?? describeIllustrator(illustrator.name, profile?.cards ?? []);
  return { title: illustrator.name, description: description ?? undefined };
}

export default async function IllustratorPage({ params }: PageProps<"/illustrators/[slug]">) {
  const slug = decodeURIComponent((await params).slug);
  const [illustrator, profile] = await Promise.all([getIllustrator(slug), getIllustratorProfile(slug)]);
  if (!illustrator) notFound();
  const cards = illustrator.cards.filter((c) => c.imageBaseUrl);
  const facts = describeIllustrator(illustrator.name, profile?.cards ?? []);

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-sm text-text-subtle">
        <Link href="/illustrators" className="hover:text-text">
          Illustrators
        </Link>
      </nav>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">{illustrator.name}</h1>
      <div className="mt-4 max-w-2xl space-y-3 leading-relaxed text-text-muted">
        {profile?.bio && <p className="text-text">{profile.bio}</p>}
        {facts ? <p>{facts}</p> : <p>{cardCount(cards.length)}</p>}
        {profile?.bio && (
          <p className="text-xs text-text-subtle">
            Biography based on{" "}
            <a
              href="https://bulbapedia.bulbagarden.net/"
              className="underline underline-offset-2 hover:text-text"
            >
              Bulbapedia
            </a>{" "}
            (CC BY-NC-SA 2.5).
          </p>
        )}
      </div>
      <div className="mt-12">
        <CardGrid cards={cards} priorityCount={6} />
      </div>
    </PageContainer>
  );
}
