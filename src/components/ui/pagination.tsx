import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";
import { buttonClasses } from "./button";

/** Page 1 lives at the base path, later pages at `${basePath}/page/${n}`. */
export function pageHref(basePath: string, page: number): string {
  return page <= 1 ? basePath : `${basePath}/page/${page}`;
}

/** The page numbers to show: the first, the last and the current one with its neighbours. */
export function pageNumbers(page: number, pageCount: number): (number | "gap")[] {
  const shown = [...new Set([1, page - 1, page, page + 1, pageCount])]
    .filter((n) => n >= 1 && n <= pageCount)
    .sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  for (const n of shown) {
    const last = out.at(-1);
    if (typeof last === "number" && n - last === 2) out.push(n - 1);
    else if (typeof last === "number" && n - last > 2) out.push("gap");
    out.push(n);
  }
  return out;
}

// No prefetch: every prefetched page is rendered and stored by Vercel (ISR writes).
export function Pagination({
  basePath,
  page,
  pageCount,
}: {
  basePath: string;
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;
  const step = buttonClasses("secondary");
  const number = "inline-grid size-10 place-items-center rounded-corner text-sm";

  return (
    <nav aria-label="Pages" className="mt-14 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && (
        <Link href={pageHref(basePath, page - 1)} prefetch={false} rel="prev" className={step}>
          <ChevronLeftIcon className="size-4" />
          Previous
        </Link>
      )}
      {/* On phones the numbers take their own row above Previous and Next. */}
      <ol className="order-first flex w-full flex-wrap items-center justify-center gap-1 sm:order-none sm:w-auto">
        {pageNumbers(page, pageCount).map((n, i) => (
          <li key={n === "gap" ? `gap-${i}` : n}>
            {n === "gap" ? (
              <span aria-hidden className={`${number} text-text-subtle`}>
                …
              </span>
            ) : n === page ? (
              // Raised like the chosen option of the main menu, so the current page stands out in
              // both themes (a sunken square vanished into the dark page).
              <span
                aria-current="page"
                className={`${number} border border-border-strong bg-surface-raised font-control font-bold text-text shadow-raised`}
              >
                {n}
              </span>
            ) : (
              <Link
                href={pageHref(basePath, n)}
                prefetch={false}
                aria-label={`Page ${n}`}
                className={`${number} text-text-muted hover:text-accent`}
              >
                {n}
              </Link>
            )}
          </li>
        ))}
      </ol>
      {page < pageCount && (
        <Link href={pageHref(basePath, page + 1)} prefetch={false} rel="next" className={step}>
          Next
          <ChevronRightIcon className="size-4" />
        </Link>
      )}
    </nav>
  );
}
