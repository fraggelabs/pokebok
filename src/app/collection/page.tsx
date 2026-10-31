import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";

export const metadata: Metadata = { title: "Collection" };

export default function CollectionPage() {
  return (
    <ComingSoon
      title="Your collection"
      description="Track the cards you own and the ones you are looking for."
    />
  );
}
