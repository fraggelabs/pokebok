import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";

export const metadata: Metadata = { title: "Illustrators" };

export default function IllustratorsPage() {
  return <ComingSoon title="Illustrators" description="Discover the artists behind the cards." />;
}
