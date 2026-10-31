"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActivePath, mainNav } from "@/lib/navigation";

export function HeaderNavLinks() {
  const pathname = usePathname();

  return (
    <ul className="flex items-center gap-1">
      {mainNav
        .filter((item) => item.inHeader)
        .map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="rounded-full px-3.5 py-2 text-sm text-text-muted transition-colors hover:text-text aria-[current=page]:bg-surface-sunken aria-[current=page]:text-text"
              >
                {item.label}
              </Link>
            </li>
          );
        })}
    </ul>
  );
}

export function MobileNavBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-header pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {mainNav
          .filter((item) => item.inMobileBar)
          .map((item) => {
            const active = isActivePath(pathname, item.href);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="flex flex-col items-center gap-1 py-2.5 text-[0.6875rem] text-text-subtle transition-colors aria-[current=page]:text-text"
                >
                  <Icon className="size-[1.375rem]" />
                  {item.label}
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}
