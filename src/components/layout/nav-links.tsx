"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActivePath, mainNav } from "@/lib/navigation";

export function HeaderNavLinks() {
  const pathname = usePathname();

  return (
    <ul className="flex items-center gap-0.5 rounded-full border border-border bg-surface-sunken/60 p-1">
      {mainNav
        .filter((item) => item.inHeader)
        .map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="block rounded-full px-3.5 py-1.5 text-sm text-text-muted transition hover:text-text active:scale-[0.97] aria-[current=page]:bg-surface-raised aria-[current=page]:font-medium aria-[current=page]:text-text aria-[current=page]:shadow-card"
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
                  className="group flex flex-col items-center gap-1 py-2 text-[0.6875rem] text-text-subtle transition-colors aria-[current=page]:font-medium aria-[current=page]:text-text"
                >
                  <span className="grid h-7 w-12 place-items-center rounded-full transition group-active:scale-90 group-aria-[current=page]:bg-cta group-aria-[current=page]:text-cta-text">
                    <Icon className="size-[1.25rem]" />
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}
