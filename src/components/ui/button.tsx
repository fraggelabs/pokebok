import Link, { type LinkProps } from "next/link";
import type { ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

/**
 * Every button and button-like link on the site comes from here, so they look and press alike.
 * primary: the bronze, tactile call to action (one per area); secondary: a raised surface;
 * ghost: text that gains a surface on hover; danger: irreversible actions. All share the global
 * focus ring (globals.css) and a pressed state.
 */
export function buttonClasses(variant: Variant = "secondary", size: Size = "md", extra = "") {
  // Height and padding follow the text size, so the text fills every button in the same proportion.
  const base =
    "inline-flex h-[2.5em] shrink-0 items-center justify-center gap-[0.5em] px-[1.25em] font-control leading-none font-bold whitespace-nowrap select-none focus-visible:outline-offset-3 disabled:pointer-events-none disabled:opacity-50";
  const sizes: Record<Size, string> = {
    sm: "text-[0.9rem] [--edge-height:2px]",
    md: "text-base",
    lg: "text-[1.2rem]",
  };
  const variants: Record<Variant, string> = {
    primary: "tactile bg-cta text-cta-text [--edge:var(--cta-edge)] hover:bg-cta-hover",
    secondary:
      "tactile border border-border-strong bg-surface-raised text-text [--edge:var(--border-strong)] hover:bg-surface",
    ghost: "text-text-muted transition-colors hover:bg-surface-sunken hover:text-text active:scale-[0.98]",
    // Irreversible actions (deleting the account): the secondary shape in red.
    danger:
      "tactile border border-red-700/60 bg-surface-raised text-red-700 [--edge:rgb(185_28_28/0.45)] hover:bg-red-700 hover:text-white dark:border-red-400/60 dark:text-red-300 dark:hover:bg-red-500 dark:hover:text-white",
  };
  // A button inside a padded container passes its own radius (rounded-corner-inner) to follow it.
  const corner = /rounded-/.test(extra) ? "" : "rounded-corner";
  return `${base} ${corner} ${sizes[size]} ${variants[variant]} ${extra}`;
}

/**
 * A segmented control: a sunken track with options, the chosen one raised. Used for the main
 * navigation and for switches like a card's finish. Mark the chosen option with aria-current
 * (links) or aria-pressed (buttons).
 */
export const segmentTrack =
  // A clear outline and a slight inset, so the control reads as one switch on any background.
  "flex items-center gap-0.5 rounded-corner border border-border-strong bg-surface-sunken p-1 shadow-track";
// Hovering an option tints it in the link colour, so it is clear which one the pointer is on;
// the chosen option keeps its raised look.
export const segmentOption =
  "block rounded-corner-inner px-3.5 py-1.5 font-control font-semibold text-text-muted transition hover:bg-hover-bg hover:text-hover-text active:scale-[0.97] aria-[current=page]:bg-surface-raised aria-[current=page]:text-text aria-[current=page]:shadow-raised aria-[current=page]:hover:bg-surface-raised aria-[current=page]:hover:text-hover-text aria-pressed:bg-surface-raised aria-pressed:text-text aria-pressed:shadow-raised aria-pressed:hover:bg-surface-raised";

/** A round icon-only button or link (search, theme, account in the header), with the same hover tint. */
export const iconButton =
  "grid size-9 place-items-center rounded-full text-text-muted transition hover:bg-hover-bg hover:text-hover-text hover:ring-1 hover:ring-border-strong hover:ring-inset active:scale-95 sm:size-10";

export function ButtonLink({
  variant,
  size,
  className,
  children,
  ...props
}: LinkProps & {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  return (
    <Link {...props} className={buttonClasses(variant, size, className)}>
      {children}
    </Link>
  );
}
