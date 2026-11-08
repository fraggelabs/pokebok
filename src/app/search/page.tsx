import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { SearchForm, SearchFormWithQuery, SearchResults } from "@/components/search/card-search";

// Result pages are not indexed (endless query variations); the cards they link to are.
export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } };

/** The card search: the box, filled in with the query, and the matching cards right below it. */
export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <PageContainer>
      <PageIntro title="Search" />
      <Suspense fallback={<SearchForm />}>
        <SearchFormWithQuery searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
