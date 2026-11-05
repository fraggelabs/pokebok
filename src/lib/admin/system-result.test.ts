import { describe, expect, it } from "vitest";
import { systemResult } from "./system-result";

describe("systemResult", () => {
  it("describes a finished action", () => {
    expect(systemResult({ done: "cache" })?.message).toBe("The cache was refreshed.");
    expect(systemResult({ done: "effects", cards: "94" })?.message).toBe(
      "Updated 94 cards, and refreshed the cache.",
    );
    expect(systemResult({ done: "sync", cards: "190", sets: "5", deferred: "0" })?.message).toBe(
      "Imported 190 cards from 5 sets, and refreshed the cache.",
    );
    expect(systemResult({ done: "sync", cards: "1500", sets: "1", deferred: "2" })?.message).toBe(
      "Imported 1,500 cards from 1 set, and refreshed the cache. 2 sets left for the next run.",
    );
  });

  it("says when an import found nothing", () => {
    expect(systemResult({ done: "sync", cards: "0", sets: "0", deferred: "0" })?.message).toBe(
      "No new cards or images were found.",
    );
  });

  it("marks failures as errors", () => {
    expect(systemResult({ error: "sync" })?.tone).toBe("error");
    expect(systemResult({ error: "effects" })?.tone).toBe("error");
    expect(systemResult({ effects: "preview", changed: "1" })?.tone).toBe("error");
  });

  it("ignores anything else in the address", () => {
    expect(systemResult({})).toBeNull();
    expect(systemResult({ effects: "preview" })).toBeNull();
    expect(systemResult({ done: "<script>" })).toBeNull();
    expect(systemResult({ done: "effects", cards: "<script>" })).toBeNull();
    expect(systemResult({ done: "effects", cards: ["1", "2"] })).toBeNull();
    expect(systemResult({ done: "sync", cards: "1" })).toBeNull();
  });
});
