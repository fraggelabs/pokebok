import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TagView } from "@/components/discovery/tagged-pages";
import { getTagPage, getTags } from "@/lib/discovery/queries";
import { tagDescription } from "@/lib/seo";

export async function generateStaticParams() {
  return (await getTags()).map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/tags/[slug]">): Promise<Metadata> {
  const tag = await getTagPage((await params).slug, 1);
  return tag
    ? { title: `${tag.nameEn} artwork`, description: tagDescription(tag.nameEn, tag.description, tag.total) }
    : {};
}

export default async function TagPage({ params }: PageProps<"/tags/[slug]">) {
  const tag = await getTagPage((await params).slug, 1);
  if (!tag) notFound();
  return <TagView tag={tag} />;
}
