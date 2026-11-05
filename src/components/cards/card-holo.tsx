"use client";

import "./holo.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { EffectProfile } from "@/lib/catalog/rarity";
import { cardFrame, evolutionPortrait, foilZone, portraitCut } from "@/lib/holo/frame";
import { artMaskFor, mayHaveArtMask, type ArtMask } from "@/lib/holo/masks";
import {
  REST,
  STILL_POINT,
  holoVars,
  introPoint,
  pointerOnCard,
  stepSpring,
  type HoloPoint,
  type SpringState,
} from "@/lib/holo/motion";

type Props = {
  profile: EffectProfile;
  /** Positions the artwork window for classic and reverse holo (layouts differ by era). */
  setId: string;
  /** Evolved cards show a portrait of the earlier stage, which the holo leaves out. */
  stage?: string | null;
  /** Decides how much of that portrait whole-card foil leaves out (holo/frame.ts). */
  rarityCode?: string | null;
  /** Trainers print their artwork elsewhere than Pokémon (holo/frame.ts). */
  category?: string | null;
  /** Picks the card's exact artwork mask where there is one (holo/masks.ts). */
  cardId?: string;
  children: ReactNode;
  /**
   * detail: always on, plays a short sweep on open, follows touch drags.
   * showcase: like detail with the gentler tilt of a tile (the homepage's hand of cards).
   * tile: light layers mount on the first mouse hover only; touch scrolling stays untouched.
   */
  mode?: "detail" | "showcase" | "tile";
};

/**
 * Holographic card: light layers over the unchanged card image, driven by the pointer through
 * CSS custom properties (see holo.css). Animation runs on requestAnimationFrame only while the
 * spring is moving. Reduced-motion users get a still sheen without tilt.
 */
export function CardHolo({
  profile,
  setId,
  stage,
  rarityCode,
  category,
  cardId,
  children,
  mode = "detail",
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const spring = useRef<SpringState>({ value: { ...REST }, velocity: { x: 0, y: 0, o: 0 } });
  const target = useRef<HoloPoint>({ ...REST });
  const frame = useRef(0);
  const intro = useRef<{ start: number | null } | null>(null);
  const still = useRef(false);
  const alwaysOn = mode !== "tile";
  const [armed, setArmed] = useState(alwaysOn);
  const maxTilt = mode === "detail" ? 14 : 9;
  // Classic and reverse holo foil only the artwork: use the set's exact mask once it's loaded.
  const masked = (profile === "holo-classic" || profile === "reverse-holo") && !!cardId;
  const [mask, setMask] = useState<ArtMask | null | undefined>(undefined);
  useEffect(() => {
    if (!armed || !masked) return;
    let live = true;
    artMaskFor(cardId!, setId).then((found) => live && setMask(found));
    return () => {
      live = false;
    };
  }, [armed, masked, cardId, setId]);
  const waiting = masked && mask === undefined && mayHaveArtMask(setId);

  function apply(point: HoloPoint, tilt = maxTilt) {
    const el = root.current;
    if (!el) return;
    for (const [name, value] of Object.entries(holoVars(point, tilt))) el.style.setProperty(name, value);
  }

  function loop(now: number) {
    if (intro.current) {
      intro.current.start ??= now;
      const point = introPoint(now - intro.current.start);
      if (point) target.current = point;
      else {
        intro.current = null;
        target.current = { ...REST };
      }
    }
    const settled = stepSpring(spring.current, target.current);
    apply(spring.current.value);
    if (settled && !intro.current) {
      frame.current = 0;
      if (root.current) root.current.dataset.active = "false";
      return;
    }
    frame.current = requestAnimationFrame(loop);
  }

  function run() {
    if (frame.current) return;
    if (root.current) root.current.dataset.active = "true";
    frame.current = requestAnimationFrame(loop);
  }

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    still.current = media.matches;
    if (alwaysOn) {
      if (still.current) apply(STILL_POINT, 0);
      else if (profile !== "none") {
        intro.current = { start: null };
        run();
      }
    }
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
    // Runs once per card; the profile only switches the CSS, not the motion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const touch = event.pointerType === "touch";
    if (touch && mode === "tile") return;
    if (!armed) setArmed(true);
    if (still.current) {
      apply(STILL_POINT, 0);
      return;
    }
    intro.current = null;
    const rect = event.currentTarget.getBoundingClientRect();
    target.current = { ...pointerOnCard(event.clientX, event.clientY, rect), o: 1 };
    run();
  }

  function onPointerEnd(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" && mode === "tile") return;
    if (still.current) {
      if (mode === "tile") apply(REST, 0);
      return;
    }
    target.current = { ...REST };
    run();
  }

  return (
    <div
      ref={root}
      className="holo"
      data-profile={profile}
      data-frame={cardFrame(setId, category)}
      data-portrait={evolutionPortrait(setId, stage) ?? undefined}
      data-portrait-cut={portraitCut({ setId, stage, rarity: rarityCode, profile }) ?? undefined}
      data-foil-zone={foilZone({ setId, rarity: rarityCode, profile }) ?? undefined}
      data-art-mask={mask ? "" : waiting ? "pending" : undefined}
      style={
        mask
          ? ({
              "--art-mask": `url("${mask.url}")`,
              "--mask-left": mask.place[0],
              "--mask-top": mask.place[1],
              "--mask-width": mask.place[2],
              "--mask-height": mask.place[3],
              ...(mask.window && {
                "--window-left": mask.window[0],
                "--window-top": mask.window[1],
                "--window-width": mask.window[2],
                "--window-height": mask.window[3],
              }),
            } as React.CSSProperties)
          : undefined
      }
      data-mode={mode}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerMove}
      onPointerLeave={onPointerEnd}
      onPointerUp={(e) => e.pointerType === "touch" && onPointerEnd(e)}
      onPointerCancel={onPointerEnd}
    >
      <div className="holo__card">
        {children}
        {armed && (
          <>
            <div aria-hidden className="holo__layer holo__shine" />
            <div aria-hidden className="holo__layer holo__sparkle" />
            <div aria-hidden className="holo__layer holo__glare" />
          </>
        )}
      </div>
    </div>
  );
}
