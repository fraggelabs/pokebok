import type { ReactNode } from "react";
import { PageContainer } from "@/components/layout/page-intro";

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <PageContainer>
      <article className="max-w-2xl">
        <h1 className="text-4xl font-extrabold tracking-tight">{title}</h1>
        <p className="mt-3 text-sm text-text-subtle">Last updated {updated}</p>
        <div className="mt-10 space-y-4 leading-relaxed text-text-muted [&_a]:link [&_h2]:mt-10 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-text [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-text [&_ul]:space-y-2">
          {children}
        </div>
      </article>
    </PageContainer>
  );
}
