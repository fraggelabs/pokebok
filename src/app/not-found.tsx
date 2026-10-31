import Link from "next/link";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";

export default function NotFound() {
  return (
    <PageContainer>
      <PageIntro title="Not found">
        We couldn&apos;t find that page. The card or set may not be in our Japanese catalog.
      </PageIntro>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/explore"
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-contrast hover:opacity-90"
        >
          Search cards
        </Link>
        <Link
          href="/sets"
          className="rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium hover:bg-surface-sunken"
        >
          Browse sets
        </Link>
      </div>
    </PageContainer>
  );
}
