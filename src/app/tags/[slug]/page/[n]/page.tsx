import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageTitle, parsePageParam, TagView } from "@/components/discovery/tagged-pages";
import { CARDS_PER_PAGE, getTagPage, getTags } from "@/lib/discovery/queries";

// Page 2 of each long tag is built ahead; later pages render on first visit.
export async function generateStaticParams() {
  return (await getTags()).filter((t) => t.count > CARDS_PER_PAGE).map((t) => ({ slug: t.slug, n: "2" }));
}

async function load(params: PageProps<"/tags/[slug]/page/[n]">["params"]) {
  const { slug, n } = await params;
  const page = parsePageParam(n);
  return page ? getTagPage(slug, page) : null;
}

export async function generateMetadata({ params }: PageProps<"/tags/[slug]/page/[n]">): Promise<Metadata> {
  const tag = await load(params);
  return tag ? { title: pageTitle(`${tag.nameEn} artwork`, tag.page) } : {};
}

export default async function TagPageN({ params }: PageProps<"/tags/[slug]/page/[n]">) {
  const tag = await load(params);
  if (!tag) notFound();
  return <TagView tag={tag} />;
}
