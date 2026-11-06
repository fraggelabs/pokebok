import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageOf, pageTitle, parsePageParam } from "@/components/discovery/tagged-pages";
import { getIllustrator } from "@/lib/catalog/queries";
import { IllustratorView, POPULAR_ILLUSTRATORS } from "../../illustrator-view";

// Page 2 of the most prolific illustrators is built ahead; later pages render on first visit.
export function generateStaticParams() {
  return POPULAR_ILLUSTRATORS.map((slug) => ({ slug, n: "2" }));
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
