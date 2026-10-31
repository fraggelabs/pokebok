import type { ComponentType, SVGProps } from "react";
import { AlbumIcon, BrushIcon, CardsIcon, HomeIcon, StackIcon } from "@/components/ui/icons";

export type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Shown in the desktop header; the home link is the wordmark there. */
  inHeader: boolean;
};

export const mainNav: NavItem[] = [
  { href: "/", label: "Home", icon: HomeIcon, inHeader: false },
  { href: "/explore", label: "Explore", icon: CardsIcon, inHeader: true },
  { href: "/sets", label: "Sets", icon: StackIcon, inHeader: true },
  { href: "/illustrators", label: "Illustrators", icon: BrushIcon, inHeader: true },
  { href: "/collection", label: "Collection", icon: AlbumIcon, inHeader: true },
];

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
