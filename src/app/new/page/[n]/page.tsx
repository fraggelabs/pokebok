import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NewCardsView, pageOf, pageTitle, parsePageParam } from "@/components/discovery/tagged-pages";
import { getLatestCards, NEW_CARDS_LIMIT } from "@/lib/catalog/queries";
import { CARDS_PER_PAGE } from "@/lib/discovery/queries";

// Page 2 is built ahead when there is one; later pages render on first visit.
export async function generateStaticParams() {
  const cards = await getLatestCards(NEW_CARDS_LIMIT);
  return cards.length > CARDS_PER_PAGE ? [{ n: "2" }] : [];
}

async function load(params: PageProps<"/new/page/[n]">["params"]) {
  const page = parsePageParam((await params).n);
  return page ? pageOf(await getLatestCards(NEW_CARDS_LIMIT), page) : null;
}

export async function generateMetadata({ params }: PageProps<"/new/page/[n]">): Promise<Metadata> {
  const data = await load(params);
  return data ? { title: pageTitle("New cards", data.page) } : {};
}

export default async function NewCardsPageN({ params }: PageProps<"/new/page/[n]">) {
  const data = await load(params);
  if (!data) notFound();
  return <NewCardsView data={data} />;
}
