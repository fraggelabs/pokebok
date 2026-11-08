import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/layout/page-intro";
import { SearchForm, SearchFormWithQuery, SearchResults } from "@/components/search/card-search";

// Result pages are not indexed (endless query variations); the cards they link to are.
export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } };

/** The card search: the box, filled in with the query, and the matching cards right below it. */
export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <PageContainer>
      <h1 className="text-center font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Search</h1>
      <Suspense fallback={<SearchForm centered />}>
        <SearchFormWithQuery searchParams={searchParams} centered />
      </Suspense>
      <Suspense fallback={null}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
