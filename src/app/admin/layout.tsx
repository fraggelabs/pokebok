import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageContainer } from "@/components/layout/page-intro";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

const links = [
  { href: "/admin", label: "Homepage & themes" },
  { href: "/admin/review", label: "Tag review" },
  { href: "/admin/tags", label: "Tags" },
  { href: "/admin/releases", label: "Upcoming releases" },
  { href: "/admin/system", label: "System" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <PageContainer>
      <p className="text-xs tracking-[0.2em] text-text-subtle uppercase">Admin</p>
      <nav aria-label="Admin" className="mt-3 flex flex-wrap gap-1 border-b border-border">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="px-3 py-2 text-sm text-text-muted hover:text-accent">
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="mt-8">{children}</div>
    </PageContainer>
  );
}
