import Link from "next/link";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SearchIcon, UserIcon } from "@/components/ui/icons";
import { HeaderNavLinks } from "./nav-links";

const iconButton =
  "grid size-9 place-items-center sm:size-10 rounded-full text-text-muted transition hover:bg-surface-sunken hover:text-text active:scale-95";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-header backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:gap-6 lg:px-8">
        {/* The visible text is the accessible name ("PokeBok The art of collecting"), as voice control
            expects; the mark is decorative. */}
        <Link href="/" className="group flex shrink-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static SVG; nothing to optimize */}
          <img
            src="/brand/pokebok-mark.svg"
            alt=""
            width={36}
            height={36}
            className="size-9 transition-transform duration-300 group-hover:-rotate-6 group-active:scale-90"
          />
          <span className="flex items-baseline gap-2.5">
            <span className="font-display text-2xl leading-none font-extrabold tracking-tight sm:text-[1.75rem]">
              Poke<span className="text-brand-red">Bok</span>
            </span>
            <span className="hidden text-sm text-text-subtle lg:inline">The art of collecting</span>
          </span>
        </Link>

        {/* Centred in the space between the name and the buttons on the right. */}
        <nav aria-label="Main" className="mx-auto hidden md:block">
          <HeaderNavLinks />
        </nav>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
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
