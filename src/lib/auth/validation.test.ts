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

  it("rejects paths a browser would turn into another origin", () => {
    // Browsers drop tabs and newlines from URLs, so these mean "//evil.example".
    expect(safeNextPath("/\t/evil.example")).toBe("/collection");
    expect(safeNextPath("/\n/evil.example")).toBe("/collection");
    expect(safeNextPath("/\r\n/evil.example")).toBe("/collection");
    expect(safeNextPath("/\t\\evil.example")).toBe("/collection");
    expect(safeNextPath("javascript:alert(1)")).toBe("/collection");
  });

  it("keeps encoded characters as part of the path", () => {
    expect(safeNextPath("/%2F%2Fevil.example")).toBe("/%2F%2Fevil.example");
    expect(safeNextPath("/cards/sv03.5-199#top")).toBe("/cards/sv03.5-199#top");
  });
});
