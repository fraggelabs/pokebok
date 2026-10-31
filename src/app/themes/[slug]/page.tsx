import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ThemeView } from "@/components/discovery/tagged-pages";
import { getThemePage, getThemes } from "@/lib/discovery/queries";

export async function generateStaticParams() {
  return (await getThemes()).map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/themes/[slug]">): Promise<Metadata> {
  const theme = await getThemePage((await params).slug, 1);
  return theme ? { title: theme.title, description: theme.description ?? undefined } : {};
}

export default async function ThemePage({ params }: PageProps<"/themes/[slug]">) {
  const theme = await getThemePage((await params).slug, 1);
  if (!theme) notFound();
  return <ThemeView theme={theme} />;
}
