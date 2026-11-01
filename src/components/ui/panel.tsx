import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

/**
 * A rounded section of a page: a raised surface with paper grain and a soft indigo shadow.
 * `tone` washes the panel with a faint colour (a theme, an illustrator) without touching card
 * images. Content inside keeps the page's own padding rhythm.
 */
export function Panel<T extends ElementType = "section">({
  as,
  tone,
  className = "",
  children,
  ...props
}: {
  as?: T;
  /** A CSS colour for a faint wash from the top corner. */
  tone?: string;
  className?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "className" | "children">) {
  const Tag = (as ?? "section") as ElementType;
  return (
    <Tag
      {...props}
      style={tone ? ({ "--panel-tone": tone } as React.CSSProperties) : undefined}
      className={`noise rounded-3xl border border-panel-edge bg-panel p-5 shadow-panel sm:p-8 ${
        tone
          ? "bg-[radial-gradient(120%_80%_at_0%_0%,var(--panel-tone),transparent_60%),linear-gradient(var(--panel),var(--panel))]"
          : ""
      } ${className}`}
    >
      {children}
    </Tag>
  );
}
