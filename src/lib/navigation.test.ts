import { describe, expect, it } from "vitest";
import { isActivePath } from "./navigation";

describe("isActivePath", () => {
  it("matches home only exactly", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/sets", "/")).toBe(false);
  });

  it("matches a section and its sub-pages but not lookalike paths", () => {
    expect(isActivePath("/sets", "/sets")).toBe(true);
    expect(isActivePath("/sets/sv03.5", "/sets")).toBe(true);
    expect(isActivePath("/setsx", "/sets")).toBe(false);
  });
});
