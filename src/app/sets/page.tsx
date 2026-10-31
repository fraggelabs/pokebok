import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";

export const metadata: Metadata = { title: "Sets" };

export default function SetsPage() {
  return (
    <ComingSoon
      title="Sets"
      description="Japanese sets and series, from the original Expansion Pack to today."
    />
  );
}
