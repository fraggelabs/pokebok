import type { ComponentType, SVGProps } from "react";
import { AlbumIcon, BrushIcon, HomeIcon, StackIcon, ThemeIcon } from "@/components/ui/icons";

export type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Shown in the desktop header (the wordmark links home as well). */
  inHeader: boolean;
  /** Shown in the mobile bottom bar (room for five items). */
  inMobileBar: boolean;
};

export const mainNav: NavItem[] = [
  { href: "/", label: "Home", icon: HomeIcon, inHeader: true, inMobileBar: true },
  { href: "/sets", label: "Sets", icon: StackIcon, inHeader: true, inMobileBar: true },
  { href: "/themes", label: "Themes", icon: ThemeIcon, inHeader: true, inMobileBar: true },
  { href: "/illustrators", label: "Illustrators", icon: BrushIcon, inHeader: true, inMobileBar: true },
  { href: "/collection", label: "Collection", icon: AlbumIcon, inHeader: true, inMobileBar: true },
];

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
