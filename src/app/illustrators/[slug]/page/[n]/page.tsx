import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageOf, pageTitle, parsePageParam } from "@/components/discovery/tagged-pages";
import { getIllustrator, getIllustrators } from "@/lib/catalog/queries";
import { CARDS_PER_PAGE } from "@/lib/discovery/queries";
import { IllustratorView } from "../../illustrator-view";

// Page 2 of the most prolific illustrators is built ahead; later pages render on first visit.
export async function generateStaticParams() {
  return (await getIllustrators())
    .slice(0, 24)
    .filter((i) => i.imageCount > CARDS_PER_PAGE)
    .map((i) => ({ slug: i.slug, n: "2" }));
}

async function load(params: PageProps<"/illustrators/[slug]/page/[n]">["params"]) {
  const { slug, n } = await params;
  return { slug: decodeURIComponent(slug), page: parsePageParam(n) };
}

export async function generateMetadata({
  params,
}: PageProps<"/illustrators/[slug]/page/[n]">): Promise<Metadata> {
  const { slug, page } = await load(params);
  const illustrator = page ? await getIllustrator(slug) : null;
  if (
    !illustrator ||
    !page ||
    !pageOf(
      illustrator.cards.filter((c) => c.imageBaseUrl),
      page,
    )
  )
    return {};
  return { title: pageTitle(illustrator.name, page) };
}

export default async function IllustratorPageN({ params }: PageProps<"/illustrators/[slug]/page/[n]">) {
  const { slug, page } = await load(params);
  if (!page) notFound();
  return <IllustratorView slug={slug} page={page} />;
}
