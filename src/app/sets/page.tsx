import type { Metadata } from "next";
import { SetTile } from "@/components/cards/set-tile";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { getSeriesWithSets } from "@/lib/catalog/queries";

export const metadata: Metadata = { title: "Sets" };

export default async function SetsPage() {
  const series = await getSeriesWithSets();
  // Sets without any card images are left out until TCGdex publishes them.
  const withImages = series
    .map((s) => ({ ...s, sets: s.sets.filter((set) => set.imageCount > 0) }))
    .filter((s) => s.sets.length > 0);

  return (
    <PageContainer>
      <PageIntro title="Sets">Every English Pokémon card set, by series, newest first.</PageIntro>

      {withImages.map((s) => (
        <section key={s.id} aria-labelledby={`series-${s.id}`} className="mt-16">
          <h2 id={`series-${s.id}`} className="text-xl font-semibold tracking-tight">
            {s.nameEn}
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:grid-cols-5">
            {s.sets.map((set) => (
              <li key={set.id}>
                <SetTile set={set} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </PageContainer>
  );
}
