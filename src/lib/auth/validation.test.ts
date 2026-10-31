import { describe, expect, it } from "vitest";
import { safeNextPath, validateDisplayName, validateEmail, validatePassword } from "./validation";

describe("validateEmail", () => {
  it("accepts normal addresses and rejects malformed ones", () => {
    expect(validateEmail("collector@example.com")).toBeNull();
    expect(validateEmail("")).not.toBeNull();
    expect(validateEmail("no-at-sign")).not.toBeNull();
    expect(validateEmail("a@b")).not.toBeNull();
  });
});

describe("validatePassword", () => {
  it("enforces length limits", () => {
    expect(validatePassword("short")).not.toBeNull();
    expect(validatePassword("long-enough-pass")).toBeNull();
    expect(validatePassword("x".repeat(73))).not.toBeNull();
  });
});

describe("validateDisplayName", () => {
  it("limits length", () => {
    expect(validateDisplayName("Ash")).toBeNull();
    expect(validateDisplayName("x".repeat(51))).not.toBeNull();
  });
});

describe("safeNextPath", () => {
  it("keeps local paths", () => {
    expect(safeNextPath("/collection?view=wishlist")).toBe("/collection?view=wishlist");
  });

  it("rejects other origins and protocol-relative URLs", () => {
    expect(safeNextPath("https://evil.example")).toBe("/collection");
    expect(safeNextPath("//evil.example")).toBe("/collection");
    expect(safeNextPath("/\\evil.example")).toBe("/collection");
    expect(safeNextPath(null, "/account")).toBe("/account");
  });
});
