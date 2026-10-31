import { describe, expect, it } from "vitest";
import { isoWeek, pickForWeek, weekIndex } from "./rotation";

describe("isoWeek", () => {
  it("follows ISO 8601 including year boundaries", () => {
    expect(isoWeek(new Date("2026-10-31T12:00:00Z"))).toEqual({ year: 2026, week: 44 });
    expect(isoWeek(new Date("2027-01-01T12:00:00Z"))).toEqual({ year: 2026, week: 53 });
    expect(isoWeek(new Date("2024-12-30T12:00:00Z"))).toEqual({ year: 2025, week: 1 });
  });
});

describe("pickForWeek", () => {
  const themes = ["rain", "stars", "cozy"];

  it("keeps the same pick for a whole week (Monday to Sunday)", () => {
    const monday = pickForWeek(themes, new Date("2026-10-26T00:00:00Z"));
    const sunday = pickForWeek(themes, new Date("2026-11-01T23:59:00Z"));
    expect(sunday).toBe(monday);
  });

  it("moves to the next item the following week and wraps around", () => {
    const week = weekIndex(new Date("2026-10-26T00:00:00Z"));
    const picks = [0, 1, 2, 3].map((i) =>
      pickForWeek(themes, new Date(Date.UTC(1970, 0, 5) + (week + i) * 7 * 86_400_000)),
    );
    expect(new Set(picks.slice(0, 3)).size).toBe(3);
    expect(picks[3]).toBe(picks[0]);
  });

  it("handles empty lists and offsets", () => {
    expect(pickForWeek([], new Date())).toBeNull();
    const date = new Date("2026-10-31T00:00:00Z");
    expect(pickForWeek(themes, date, 1)).not.toBe(pickForWeek(themes, date));
  });
});
