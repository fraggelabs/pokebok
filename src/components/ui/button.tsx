import Link, { type LinkProps } from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

/**
 * Every button and button-like link on the site comes from here, so they look and press alike.
 * primary: the yellow, tactile call to action (one per area); secondary: a raised surface;
 * ghost: text that gains a surface on hover; danger: irreversible actions. All share the global
 * focus ring (globals.css) and a pressed state.
 */
export function buttonClasses(variant: Variant = "secondary", size: Size = "md", extra = "") {
  const base =
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap select-none focus-visible:outline-offset-3 disabled:pointer-events-none disabled:opacity-50";
  const sizes: Record<Size, string> = {
    sm: "h-8 px-3.5 text-xs [--edge-height:2px]",
    md: "h-10 px-5 text-sm",
    lg: "h-12 px-6 text-base",
  };
  const variants: Record<Variant, string> = {
    primary: "tactile bg-cta font-semibold text-cta-text [--edge:var(--cta-edge)] hover:bg-cta-hover",
    secondary:
      "tactile border border-border-strong bg-surface-raised text-text [--edge:var(--border-strong)] hover:bg-surface",
    ghost: "text-text-muted transition-colors hover:bg-surface-sunken hover:text-text active:scale-[0.98]",
    // Irreversible actions (deleting the account): the secondary shape in red.
    danger:
      "tactile border border-red-700/60 bg-surface-raised text-red-700 [--edge:rgb(185_28_28/0.45)] hover:bg-red-700 hover:text-white dark:border-red-400/60 dark:text-red-300 dark:hover:bg-red-500 dark:hover:text-white",
  };
  return `${base} ${sizes[size]} ${variants[variant]} ${extra}`;
}

/**
 * A segmented control: a sunken track with options, the chosen one raised. Used for the main
 * navigation and for switches like a card's finish. Mark the chosen option with aria-current
 * (links) or aria-pressed (buttons).
 */
export const segmentTrack =
  "flex items-center gap-0.5 rounded-full border border-border bg-surface-sunken/60 p-1";
export const segmentOption =
  "block rounded-full px-3.5 py-1.5 text-text-muted transition hover:text-text active:scale-[0.97] aria-[current=page]:bg-surface-raised aria-[current=page]:font-medium aria-[current=page]:text-text aria-[current=page]:shadow-card aria-pressed:bg-surface-raised aria-pressed:font-medium aria-pressed:text-text aria-pressed:shadow-card";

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

export function Button({
  variant,
  size,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type="button" {...props} className={buttonClasses(variant, size, className)} />;
}
