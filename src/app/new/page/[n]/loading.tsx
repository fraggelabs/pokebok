import { GalleryPageSkeleton } from "@/components/layout/page-skeletons";

// Pages after the first read their number from the URL, so a click from one page to the next
// shows this at once while the page renders (instant navigation). It sits in this segment, the
// one that changes, so it covers moving between pages too.
export default function Loading() {
  return <GalleryPageSkeleton />;
}
