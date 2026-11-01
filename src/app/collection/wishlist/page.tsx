import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectionList } from "@/components/collection/collection-list";
import { GalleryPageSkeleton } from "@/components/layout/page-skeletons";

export const metadata: Metadata = { title: "Your wishlist", robots: { index: false } };

export default function WishlistPage({ searchParams }: PageProps<"/collection/wishlist">) {
  return (
    <Suspense fallback={<GalleryPageSkeleton />}>
      <CollectionList view="wishlist" searchParams={searchParams} />
    </Suspense>
  );
}
