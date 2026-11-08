"use client";

import { useRef, type ReactNode } from "react";

/**
 * The hand's list, with tap-to-lift for touch screens (which have no hover): the first tap on a
 * card brings it to the front (data-lifted), a second tap on the same card follows its link, and
 * a tap outside the hand lets it go. Mouse and keyboard clicks are untouched.
 */
export function FanList({ label, children }: { label: string; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const touch = useRef(false);

  const listening = useRef(false);

  const release = () =>
    list.current?.querySelector(".fan__card[data-lifted]")?.removeAttribute("data-lifted");

  // Let go when the next tap lands outside the hand.
  const outside = (event: PointerEvent) => {
    if (list.current?.contains(event.target as Node)) return;
    release();
    document.removeEventListener("pointerdown", outside);
    listening.current = false;
  };

  return (
    <ul
      ref={list}
      aria-label={label}
      // A large red glow behind the hand (globals.css, docs/decisions.md).
      className="fan glow-behind [--glow-reach:-1.5rem_-6rem_-4.5rem] [--glow:color-mix(in_srgb,var(--brand-red)_32%,transparent)]"
      onPointerDown={(e) => {
        touch.current = e.pointerType === "touch" || e.pointerType === "pen";
      }}
      onClickCapture={(e) => {
        if (!touch.current) return;
        const card = (e.target as HTMLElement).closest(".fan__card");
        if (!card || card.hasAttribute("data-lifted")) return;
        e.preventDefault();
        release();
        card.setAttribute("data-lifted", "");
        if (!listening.current) {
          document.addEventListener("pointerdown", outside);
          listening.current = true;
        }
      }}
    >
      {children}
    </ul>
  );
}
