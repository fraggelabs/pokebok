import Link from "next/link";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PageContainer>
      <PageIntro title="Not found">
        We couldn&apos;t find that page. The card or set may not be in our catalog.
      </PageIntro>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/#search" className={buttonClasses("primary")}>
          Search cards
        </Link>
        <Link href="/sets" className={buttonClasses("secondary")}>
          Browse sets
        </Link>
      </div>
    </PageContainer>
  );
}
