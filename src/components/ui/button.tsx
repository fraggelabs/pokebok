import Link, { type LinkProps } from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

/**
 * Buttons in three weights. primary: the yellow, tactile call to action (one per area);
 * secondary: a raised surface; ghost: text that gains a surface on hover. All share the global
 * focus ring (globals.css) and a pressed state.
 */
export function buttonClasses(variant: Variant = "secondary", size: Size = "md", extra = "") {
  const base =
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap select-none focus-visible:outline-offset-3 disabled:pointer-events-none disabled:opacity-50";
  const sizes: Record<Size, string> = {
    md: "h-10 px-5 text-sm",
    lg: "h-12 px-6 text-base",
  };
  const variants: Record<Variant, string> = {
    primary: "tactile bg-cta font-semibold text-cta-text [--edge:var(--cta-edge)] hover:bg-cta-hover",
    secondary:
      "tactile border border-border-strong bg-surface-raised text-text [--edge:var(--border-strong)] hover:bg-surface",
    ghost: "text-text-muted transition-colors hover:bg-surface-sunken hover:text-text active:scale-[0.98]",
  };
  return `${base} ${sizes[size]} ${variants[variant]} ${extra}`;
}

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
