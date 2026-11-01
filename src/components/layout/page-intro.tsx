import type { ReactNode } from "react";

export function PageIntro({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="max-w-2xl">
      {eyebrow && <p className="mb-2 text-sm font-medium text-accent">{eyebrow}</p>}
      <h1 className="font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
        {title}
      </h1>
      {children && <div className="mt-4 text-lg leading-relaxed text-pretty text-text-muted">{children}</div>}
    </div>
  );
}

export function PageContainer({
  children,
  top = "pt-12 sm:pt-16",
}: {
  children: ReactNode;
  /** Space above the content; the homepage's stage sits closer to the header. */
  top?: string;
}) {
  return <div className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${top}`}>{children}</div>;
}
