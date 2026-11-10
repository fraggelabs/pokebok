"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

const DRAG_THRESHOLD = 6; // px a mouse must move before a press becomes a drag (and not a click)

/**
 * Rows bleed to the edge of what holds them, so cards scroll out of view at the edge rather
 * than at the text column: the page (its responsive gutter) or a Panel (its padding).
 */
export const ROW_BLEED = {
  page: "-mx-4 scroll-px-4 px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-8 lg:scroll-px-8 lg:px-8",
  panel: "-mx-5 scroll-px-5 px-5 sm:-mx-8 sm:scroll-px-8 sm:px-8",
} as const;
export type RowBleed = keyof typeof ROW_BLEED;

/**
 * A sideways-scrolling list (cards, sets). Touch scrolls natively; with a mouse the row can be
 * dragged, and arrow buttons page through it. A drag never counts as a click on the card under
 * the pointer. The arrows only show on devices with a fine pointer and hide at either end.
 */
export function ScrollRow({
  label,
  className,
  children,
}: {
  label?: string;
  /** Classes for the <ul> itself: gap, padding, bleed (-mx), snap alignment. */
  className: string;
  children: ReactNode;
}) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const drag = useRef<{ x: number; scrollLeft: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [edges, setEdges] = useState({ start: true, end: true });

  const updateEdges = useCallback(() => {
    const el = list.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    updateEdges();
    const observer = new ResizeObserver(updateEdges);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateEdges]);

  function page(direction: -1 | 1) {
    const el = list.current;
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: smooth ? "smooth" : "auto" });
  }

  function onPointerDown(event: React.PointerEvent<HTMLUListElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = { x: event.clientX, scrollLeft: event.currentTarget.scrollLeft, moved: false };
  }

  function onPointerMove(event: React.PointerEvent<HTMLUListElement>) {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.x;
    if (!state.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      state.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.dragging = "true"; // pauses snapping and text selection (CSS below)
    }
    event.currentTarget.scrollLeft = state.scrollLeft - dx;
  }

  function endDrag(event: React.PointerEvent<HTMLUListElement>) {
    const state = drag.current;
    drag.current = null;
    if (!state?.moved) return;
    suppressClick.current = true;
    delete event.currentTarget.dataset.dragging;
  }

  const arrow =
    "absolute top-[38%] z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-border-strong bg-surface-raised/95 text-text shadow-card backdrop-blur transition hover:border-accent hover:text-hover-text disabled:pointer-events-none disabled:opacity-0 pointer-fine:md:grid";

  return (
    // min-w-0: inside a grid or flex layout the wrapper must not grow to the full row width.
    <div className="relative min-w-0">
      <button
        type="button"
        aria-label="Scroll left"
        aria-controls={id}
        disabled={edges.start}
        onClick={() => page(-1)}
        className={`${arrow} -left-3`}
      >
        <ChevronLeftIcon className="size-5" />
      </button>
      <ul
        id={id}
        ref={list}
        aria-label={label}
        onScroll={updateEdges}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          if (!suppressClick.current) return;
          suppressClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
        className={`flex overflow-x-auto data-[dragging]:cursor-grabbing data-[dragging]:snap-none data-[dragging]:select-none pointer-fine:cursor-grab [&::-webkit-scrollbar]:hidden ${className}`}
      >
        {children}
      </ul>
      <button
        type="button"
        aria-label="Scroll right"
        aria-controls={id}
        disabled={edges.end}
        onClick={() => page(1)}
        className={`${arrow} -right-3`}
      >
        <ChevronRightIcon className="size-5" />
      </button>
    </div>
  );
}
