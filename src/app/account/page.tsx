import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return <ComingSoon title="Account" description="Sign in to keep your collection in sync across devices." />;
}
