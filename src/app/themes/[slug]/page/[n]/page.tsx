import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageTitle, parsePageParam, ThemeView } from "@/components/discovery/tagged-pages";
import { CARDS_PER_PAGE, getThemePage, getThemes } from "@/lib/discovery/queries";

// Page 2 of each long theme is built ahead; later pages render on first visit.
export async function generateStaticParams() {
  return (await getThemes())
    .filter((t) => t.cardCount > CARDS_PER_PAGE)
    .map((t) => ({ slug: t.slug, n: "2" }));
}

async function load(params: PageProps<"/themes/[slug]/page/[n]">["params"]) {
  const { slug, n } = await params;
  const page = parsePageParam(n);
  return page ? getThemePage(slug, page) : null;
}

export async function generateMetadata({ params }: PageProps<"/themes/[slug]/page/[n]">): Promise<Metadata> {
  const theme = await load(params);
  return theme
    ? { title: pageTitle(theme.title, theme.page), description: theme.description ?? undefined }
    : {};
}

export default async function ThemePageN({ params }: PageProps<"/themes/[slug]/page/[n]">) {
  const theme = await load(params);
  if (!theme) notFound();
  return <ThemeView theme={theme} />;
}
