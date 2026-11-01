"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from "@/components/ui/icons";
import { buttonClasses } from "@/components/ui/button";

export type Spotlight = {
  key: string;
  /** What kind of highlight this is, e.g. "This week's theme". */
  kind: string;
  title: string;
  text: string;
  href: string;
  /** What the link does, e.g. "View theme". */
  action: string;
  /** Thumbnail art (cards or a set cover), rendered on the server. */
  visual: ReactNode;
};

const INTERVAL = 7000;
const SWIPE = 40; // px of horizontal travel that counts as a swipe

/**
 * A compact, self-advancing strip of highlights (WAI-ARIA carousel pattern). It moves on every
 * seven seconds, and stops while the pointer or keyboard focus is on it, while the tab is hidden,
 * when the visitor pauses it, and always for reduced-motion users. Swipes on touch screens.
 */
export function SpotlightCarousel({ slides }: { slides: Spotlight[] }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false); // pointer over it or focus inside
  const [reducedMotion, setReducedMotion] = useState(false);
  const swipeStart = useRef<number | null>(null);
  const count = slides.length;

  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const running = playing && !held && !reducedMotion && count > 1;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      if (document.visibilityState === "visible") go(index + 1);
    }, INTERVAL);
    return () => window.clearTimeout(timer);
  }, [running, index, go]);

  if (count === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Highlights"
      className="noise relative overflow-hidden rounded-3xl border border-panel-edge bg-panel shadow-panel"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
    >
      <div
        // Announce slide changes only when the visitor moves the carousel themselves.
        aria-live={running ? "off" : "polite"}
        className="flex touch-pan-y transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{ transform: `translateX(-${index * 100}%)` }}
        onPointerDown={(e) => (swipeStart.current = e.clientX)}
        onPointerUp={(e) => {
          if (swipeStart.current === null) return;
          const dx = e.clientX - swipeStart.current;
          swipeStart.current = null;
          if (Math.abs(dx) > SWIPE) go(index + (dx < 0 ? 1 : -1));
        }}
      >
        {slides.map((slide, i) => (
          <div
            key={slide.key}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}: ${slide.title}`}
            aria-hidden={i !== index}
            inert={i !== index}
            className="flex w-full shrink-0 items-center gap-5 p-4 pr-5 sm:gap-8 sm:p-5 sm:pr-8"
          >
            <div className="w-28 shrink-0 sm:w-44">{slide.visual}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-accent">{slide.kind}</p>
              <p className="mt-0.5 truncate font-display text-xl font-extrabold tracking-tight sm:text-2xl">
                {slide.title}
              </p>
              <p className="mt-1 line-clamp-2 max-w-xl text-sm text-text-muted">{slide.text}</p>
            </div>
            <div className="hidden sm:block">
              <Link href={slide.href} className={buttonClasses("secondary", "md")}>
                {slide.action}
              </Link>
            </div>
            {/* On phones the whole slide is the link. */}
            <Link href={slide.href} className="absolute inset-0 sm:hidden" aria-label={slide.title} />
          </div>
        ))}
      </div>

      {count > 1 && (
        <div className="relative z-10 flex items-center justify-between gap-3 border-t border-panel-edge px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-1.5">
            {slides.map((slide, i) => (
              <button
                key={slide.key}
                type="button"
                aria-label={`Show ${slide.kind.toLowerCase()}: ${slide.title}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => go(i)}
                className="group grid h-6 place-items-center px-1"
              >
                <span className="relative block h-1.5 w-1.5 overflow-hidden rounded-full bg-border-strong transition-all duration-300 group-hover:bg-text-subtle group-aria-[current=true]:w-8">
                  {i === index && (
                    // The bar fills over the slide's time on screen (stopped when the carousel is).
                    <span
                      key={index}
                      className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-cta"
                      style={{
                        animation: `spotlight-progress ${INTERVAL}ms linear both`,
                        animationPlayState: running ? "running" : "paused",
                      }}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pause highlights" : "Play highlights"}
              className={buttonClasses("ghost", "md", "!size-9 !px-0")}
              hidden={reducedMotion}
            >
              {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
            </button>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Previous highlight"
              className={buttonClasses("ghost", "md", "!size-9 !px-0")}
            >
              <ChevronLeftIcon className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Next highlight"
              className={buttonClasses("ghost", "md", "!size-9 !px-0")}
            >
              <ChevronRightIcon className="size-5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
