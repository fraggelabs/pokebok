import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CollectionOverview } from "@/components/collection/collection-overview";
import { PageContainer } from "@/components/layout/page-intro";
import { GalleryPageSkeleton } from "@/components/layout/page-skeletons";
import { favoriteIllustrator, setProgress } from "@/lib/collection/filters";
import {
  getCollection,
  getCollectionValue,
  getCounts,
  getPreview,
  getSignedInUserId,
} from "@/lib/collection/queries";

export const metadata: Metadata = { title: "Your collection", robots: { index: false } };

const PREVIEW_CARDS = 12;

export default function CollectionPage({ searchParams }: PageProps<"/collection">) {
  return (
    <Suspense fallback={<GalleryPageSkeleton />}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}

async function Overview({ searchParams }: { searchParams: PageProps<"/collection">["searchParams"] }) {
  if (!(await getSignedInUserId())) redirect("/auth/sign-in?next=/collection");

  // The full lists used to live here as /collection?view=wishlist&set=…; keep those links working.
  const params = await searchParams;
  const { view, ...rest } = params;
  const query = new URLSearchParams(
    Object.entries(rest).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])),
  ).toString();
  if (view === "wishlist") redirect(`/collection/wishlist${query ? `?${query}` : ""}`);
  if (view || query) redirect(`/collection/album${query ? `?${query}` : ""}`);

  const [owned, wishlist, counts, value] = await Promise.all([
    getCollection("owned"),
    getPreview("wishlist", PREVIEW_CARDS),
    getCounts(),
    getCollectionValue(),
  ]);

  return (
    <PageContainer>
      <CollectionOverview
        owned={owned.slice(0, PREVIEW_CARDS)}
        ownedCount={counts.owned}
        wishlist={wishlist}
        wishlistCount={counts.wishlist}
        setCount={new Set(owned.map((c) => c.setId)).size}
        favorite={favoriteIllustrator(owned)}
        progress={setProgress(owned).slice(0, 6)}
        value={value}
      />
    </PageContainer>
  );
}
