import type { Metadata } from "next";
import { IllustratorList } from "@/components/catalog/illustrator-list";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { getIllustrators } from "@/lib/catalog/queries";

export const metadata: Metadata = { title: "Illustrators" };

export default async function IllustratorsPage() {
  const illustrators = (await getIllustrators())
    .filter((i) => i.imageCount > 0)
    .map(({ name, slug, imageCount }) => ({ name, slug, imageCount }));

  return (
    <PageContainer>
      <PageIntro title="Illustrators">Discover the artists behind the cards.</PageIntro>
      <IllustratorList illustrators={illustrators} />
    </PageContainer>
  );
}
