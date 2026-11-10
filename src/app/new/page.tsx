import type { Metadata } from "next";
import { NewCardsView, pageOf } from "@/components/discovery/tagged-pages";
import { getLatestCards, NEW_CARDS_LIMIT } from "@/lib/catalog/queries";

export const metadata: Metadata = {
  title: "New cards",
  description: "Every card from the newest Japanese Pokémon TCG sets, newest first.",
};

export default async function NewCardsPage() {
  // pageOf never returns null for page 1, even when there are no cards.
  const data = pageOf(await getLatestCards(NEW_CARDS_LIMIT), 1)!;
  return <NewCardsView data={data} />;
}
