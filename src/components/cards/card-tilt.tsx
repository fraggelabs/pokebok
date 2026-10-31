"use client";

import { useRef, type ReactNode } from "react";

/**
 * Gentle perspective tilt that follows the pointer and eases back on leave. A first version
 * of the card interaction; holographic layers arrive in Phase 6. Touch only tilts while the
 * finger is pressed on the card (vertical page scrolling stays native via touch-action), and
 * reduced-motion users get a static card.
 */
export function CardTilt({ children, maxTilt = 10 }: { children: ReactNode; maxTilt?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  function reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function onMove(event: React.PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    if (event.pointerType === "touch" && event.buttons === 0) return;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.transition = "transform 80ms ease-out";
      el.style.transform = `perspective(900px) rotateX(${(-y * maxTilt).toFixed(2)}deg) rotateY(${(x * maxTilt).toFixed(2)}deg) scale(1.02)`;
    });
  }

  function onLeave() {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    el.style.transition = "transform 600ms cubic-bezier(0.22, 1, 0.36, 1)";
    el.style.transform = "";
  }

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onPointerUp={onLeave}
      onPointerCancel={onLeave}
      className="touch-pan-y will-change-transform"
    >
      {children}
    </div>
  );
}
