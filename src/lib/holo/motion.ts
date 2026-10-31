/**
 * Motion maths for the holo cards, kept free of DOM code so it can be unit tested.
 * x and y are the pointer position on the card (0–1), o is the effect strength (0–1).
 */

export type HoloPoint = { x: number; y: number; o: number };
export type SpringState = { value: HoloPoint; velocity: HoloPoint };

export const REST: HoloPoint = { x: 0.5, y: 0.5, o: 0 };

const KEYS = ["x", "y", "o"] as const;

/** One frame of a damped spring towards the target. Returns whether it has settled. */
export function stepSpring(state: SpringState, target: HoloPoint, stiffness = 0.11, damping = 0.74): boolean {
  let settled = true;
  for (const key of KEYS) {
    const delta = target[key] - state.value[key];
    state.velocity[key] = (state.velocity[key] + delta * stiffness) * damping;
    state.value[key] += state.velocity[key];
    if (Math.abs(delta) > 0.001 || Math.abs(state.velocity[key]) > 0.001) settled = false;
  }
  if (settled) Object.assign(state.value, target);
  return settled;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Pointer position relative to the card box, clamped to the card. */
export function pointerOnCard(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): { x: number; y: number } {
  return {
    x: clamp01((clientX - rect.left) / rect.width),
    y: clamp01((clientY - rect.top) / rect.height),
  };
}

/** CSS custom properties for a point. maxTilt is in degrees (0 disables tilting). */
export function holoVars(p: HoloPoint, maxTilt: number): Record<string, string> {
  const dx = p.x - 0.5;
  const dy = p.y - 0.5;
  return {
    "--mx": `${(p.x * 100).toFixed(2)}%`,
    "--my": `${(p.y * 100).toFixed(2)}%`,
    "--bgx": `${(50 + dx * 60).toFixed(2)}%`,
    "--bgy": `${(50 + dy * 60).toFixed(2)}%`,
    "--rx": `${(-dy * maxTilt * p.o).toFixed(2)}deg`,
    "--ry": `${(dx * maxTilt * p.o).toFixed(2)}deg`,
    "--o": p.o.toFixed(3),
    "--hyp": clamp01(Math.hypot(dx, dy) / Math.SQRT1_2).toFixed(3),
  };
}

/** A short sweep across the card when the detail view opens, so the foil is noticed. */
export const INTRO_MS = 1600;
export function introPoint(elapsedMs: number): HoloPoint | null {
  if (elapsedMs >= INTRO_MS) return null;
  const t = elapsedMs / INTRO_MS;
  const arc = Math.sin(Math.PI * t);
  return { x: 0.15 + 0.7 * t, y: 0.35 + 0.25 * arc, o: arc * 0.9 };
}

/** Light position shown to reduced-motion users: no movement, a still sheen. */
export const STILL_POINT: HoloPoint = { x: 0.3, y: 0.25, o: 0.45 };
