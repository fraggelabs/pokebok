import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectionView } from "@/components/collection/collection-view";
import { GalleryPageSkeleton } from "@/components/layout/page-skeletons";

export const metadata: Metadata = { title: "Your collection", robots: { index: false } };

export default function CollectionPage({ searchParams }: PageProps<"/collection">) {
  return (
    <Suspense fallback={<GalleryPageSkeleton />}>
      <CollectionView searchParams={searchParams} />
    </Suspense>
  );
}
