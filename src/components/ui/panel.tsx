import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

/**
 * A rounded section of a page: a raised surface with paper grain and a soft indigo shadow.
 * Plain by default. `feature` gives it the shared wash of featured sections (what the site puts
 * forward: recommendations, a featured illustrator). `tone` is only for rows of like panels whose
 * neighbours take turns in faint colours (the series on the Sets page). See docs/decisions.md.
 */
export function Panel<T extends ElementType = "section">({
  as,
  feature = false,
  tone,
  className = "",
  children,
  ...props
}: {
  as?: T;
  /** A featured section: the shared violet wash from the top corner. */
  feature?: boolean;
  /** A CSS colour for a faint wash from the top corner, for rows of like panels. */
  tone?: string;
  className?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "className" | "children">) {
  const Tag = (as ?? "section") as ElementType;
  const wash = tone
    ? "bg-[radial-gradient(120%_80%_at_0%_0%,var(--panel-tone),transparent_60%)]"
    : feature
      ? "feature-wash"
      : "";
  return (
    <Tag
      {...props}
      style={tone ? ({ "--panel-tone": tone } as React.CSSProperties) : undefined}
      className={`noise rounded-3xl border border-panel-edge bg-panel p-5 shadow-panel sm:p-8 ${wash} ${className}`}
    >
      {children}
    </Tag>
  );
}
