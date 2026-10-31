"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Unexpected errors inside a page. Server error details never reach the browser in production. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-3 text-sm text-text-muted">
        This page could not be loaded. It may be a temporary problem; please try again.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-contrast hover:opacity-90"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-full border border-border px-5 py-2.5 text-sm hover:bg-surface-sunken"
        >
          Home
        </Link>
      </div>
    </div>
  );
}
