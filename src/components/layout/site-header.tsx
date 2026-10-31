import Link from "next/link";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SearchIcon, UserIcon } from "@/components/ui/icons";
import { HeaderNavLinks } from "./nav-links";

const iconButton =
  "grid size-10 place-items-center rounded-full text-text-muted transition-colors hover:bg-surface-sunken hover:text-text";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-header backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        {/* The visible text is the accessible name ("PokeBok The art of collecting"), as voice control
            expects; the mark is decorative. */}
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static SVG; nothing to optimize */}
          <img src="/brand/pokebok-mark.svg" alt="" width={36} height={36} className="size-9" />
          <span className="flex items-baseline gap-2">
            <span className="text-[1.75rem] leading-none font-semibold tracking-tight">
              Poke<span className="text-brand-red">Bok</span>
            </span>
            <span className="hidden text-xs tracking-[0.2em] text-text-subtle uppercase lg:inline">
              The art of collecting
            </span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <HeaderNavLinks />
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Link href="/#search" aria-label="Search cards" className={iconButton}>
            <SearchIcon className="size-5" />
          </Link>
          <ThemeToggle />
          <Link href="/account" aria-label="Account" className={iconButton}>
            <UserIcon className="size-5" />
          </Link>
        </div>
      </div>
    </header>
  );
}
