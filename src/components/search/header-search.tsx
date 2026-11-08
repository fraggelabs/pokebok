"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { iconButton } from "@/components/ui/button";
import { CloseIcon, SearchIcon } from "@/components/ui/icons";
import { SearchBar } from "./search-bar";

/**
 * The header's search button: opens the card search in a bar just below the header, on every
 * page, so visitors can search where they are. Escape, a tap outside or a search closes it.
 */
export function HeaderSearch() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const show = () => {
    // Rendered and focused in the same tap, so phones open the keyboard straight away.
    flushSync(() => setOpen(true));
    input.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={open ? "Close search" : "Search cards"}
        aria-expanded={open}
        aria-controls="header-search"
        onClick={() => (open ? setOpen(false) : show())}
        className={`${iconButton} ${open ? "bg-hover-bg text-hover-text" : ""}`}
      >
        {open ? <CloseIcon className="size-5" /> : <SearchIcon className="size-5" />}
      </button>
      {open && (
        <div
          ref={panel}
          id="header-search"
          className="absolute inset-x-0 top-full border-b border-border/70 bg-bg px-4 py-3 shadow-panel sm:px-6 sm:py-4"
        >
          <SearchBar
            inputId="header-q"
            inputRef={input}
            className="mx-auto max-w-xl"
            onSubmit={() => setOpen(false)}
          />
        </div>
      )}
    </>
  );
}
