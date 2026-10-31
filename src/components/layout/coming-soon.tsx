import { CardSlot } from "@/components/cards/card-slot";
import { PageContainer, PageIntro } from "./page-intro";

/** Placeholder for sections whose data arrives in a later phase. */
export function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <PageContainer>
      <PageIntro title={title}>{description}</PageIntro>
      <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <CardSlot key={i} className={i > 1 ? "hidden sm:block" : ""} />
        ))}
      </div>
      <p className="mt-6 text-sm text-text-subtle">Card data is not connected yet.</p>
    </PageContainer>
  );
}
