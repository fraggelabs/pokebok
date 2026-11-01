import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectionList } from "@/components/collection/collection-list";
import { GalleryPageSkeleton } from "@/components/layout/page-skeletons";

export const metadata: Metadata = { title: "Your collection", robots: { index: false } };

export default function AlbumPage({ searchParams }: PageProps<"/collection/album">) {
  return (
    <Suspense fallback={<GalleryPageSkeleton />}>
      <CollectionList view="owned" searchParams={searchParams} />
    </Suspense>
  );
}
