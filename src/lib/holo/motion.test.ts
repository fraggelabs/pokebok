import { describe, expect, it } from "vitest";
import { INTRO_MS, REST, holoVars, introPoint, pointerOnCard, stepSpring, type SpringState } from "./motion";

describe("holo motion", () => {
  it("maps the pointer onto the card and clamps it", () => {
    const rect = { left: 100, top: 50, width: 200, height: 280 };
    expect(pointerOnCard(200, 190, rect)).toEqual({ x: 0.5, y: 0.5 });
    expect(pointerOnCard(0, 999, rect)).toEqual({ x: 0, y: 1 });
  });

  it("tilts towards the pointer, scaled by the effect strength", () => {
    const vars = holoVars({ x: 1, y: 0, o: 1 }, 10);
    expect(vars["--ry"]).toBe("5.00deg");
    expect(vars["--rx"]).toBe("5.00deg");
    expect(vars["--mx"]).toBe("100.00%");
    expect(vars["--hyp"]).toBe("1.000");
    expect(holoVars({ x: 1, y: 0, o: 0 }, 10)["--ry"]).toBe("0.00deg");
    expect(holoVars({ x: 1, y: 0, o: 1 }, 0)["--ry"]).toBe("0.00deg");
  });

  it("settles the spring on the target", () => {
    const state: SpringState = { value: { ...REST }, velocity: { x: 0, y: 0, o: 0 } };
    const target = { x: 0.9, y: 0.2, o: 1 };
    let frames = 0;
    while (!stepSpring(state, target) && frames < 500) frames++;
    expect(frames).toBeLessThan(200);
    expect(state.value).toEqual(target);
  });

  it("plays a short intro sweep and then stops", () => {
    expect(introPoint(0)?.o).toBe(0);
    expect(introPoint(INTRO_MS / 2)!.o).toBeGreaterThan(0.8);
    expect(introPoint(INTRO_MS)).toBeNull();
  });
});
