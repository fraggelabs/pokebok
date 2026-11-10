import type { ReactNode } from "react";

/**
 * The top of a detail page without art of its own (an illustrator, a Pokémon; docs/decisions.md
 * 035): the title and what there is to say about it gathered in one raised panel with the page
 * tops' bronze glow, instead of floating on the page. Page tops with art use PageTop; a theme page
 * opens with its art instead. Running text keeps a readable line length; a grid of facts may use
 * the full width.
 */
export function DetailTop({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  /** A short line above the title, such as a Pokédex number. */
  eyebrow?: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="noise relative mt-4 overflow-hidden rounded-corner border border-[var(--stage-edge)] text-[var(--stage-text)] shadow-stage stage-violet"
    >
      <div className="px-6 py-8 sm:px-10 sm:py-10">
        {/* Muted, not subtle: the glow is strongest in this corner. */}
        {eyebrow && <p className="mb-2 font-mono text-sm text-text-muted">{eyebrow}</p>}
        <h1
          id={id}
          className="font-display text-4xl leading-none font-extrabold tracking-[-0.03em] sm:text-5xl"
        >
          {title}
        </h1>
        {children && <div className="mt-5 space-y-3 leading-relaxed [&>p]:max-w-2xl">{children}</div>}
      </div>
    </section>
  );
}
