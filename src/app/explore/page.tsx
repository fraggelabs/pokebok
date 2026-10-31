import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";

export const metadata: Metadata = { title: "Explore" };

export default function ExplorePage() {
  return (
    <ComingSoon
      title="Explore"
      description="Browse every Japanese card by set, Pokémon, illustrator and rarity."
    />
  );
}
