import { GalleryPageSkeleton } from "@/components/layout/page-skeletons";

// Shown at once on a click into a theme while its page renders (instant navigation), as on the
// illustrator and Pokémon pages.
export default function Loading() {
  return <GalleryPageSkeleton />;
}
