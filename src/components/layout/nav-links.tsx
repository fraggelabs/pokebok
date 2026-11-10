"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { segmentOption, segmentTrack } from "@/components/ui/button";
import { isActivePath, mainNav } from "@/lib/navigation";

export function HeaderNavLinks() {
  const pathname = usePathname();

  return (
    <ul className={segmentTrack}>
      {mainNav
        .filter((item) => item.inHeader)
        .map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`${segmentOption} text-[0.9rem]`}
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
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-header pb-[env(safe-area-inset-bottom)] shadow-bar-up backdrop-blur-xl md:hidden"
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
                  className="group flex flex-col items-center gap-1 py-2 font-control text-xs font-semibold text-text-subtle transition-colors aria-[current=page]:text-text"
                >
                  <span className="grid h-7 w-12 place-items-center rounded-corner transition group-active:scale-90 group-aria-[current=page]:bg-cta group-aria-[current=page]:text-cta-text group-aria-[current=page]:shadow-raised">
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
