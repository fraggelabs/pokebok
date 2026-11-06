import type { Metadata } from "next";
import { describeIllustrator } from "@/lib/catalog/illustrator-profile";
import { getIllustrator, getIllustratorProfile } from "@/lib/catalog/queries";
import { IllustratorView, POPULAR_ILLUSTRATORS } from "./illustrator-view";

export function generateStaticParams() {
  return POPULAR_ILLUSTRATORS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/illustrators/[slug]">): Promise<Metadata> {
  const slug = decodeURIComponent((await params).slug);
  const [illustrator, profile] = await Promise.all([getIllustrator(slug), getIllustratorProfile(slug)]);
  if (!illustrator) return {};
  const description = profile?.bio ?? describeIllustrator(illustrator.name, profile?.cards ?? []);
  return { title: illustrator.name, description: description ?? undefined };
}

export default async function IllustratorPage({ params }: PageProps<"/illustrators/[slug]">) {
  return <IllustratorView slug={decodeURIComponent((await params).slug)} page={1} />;
}
