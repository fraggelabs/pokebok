import { describe, expect, it, vi } from "vitest";
import { retryOnTimeout } from "./retry";

const timeout = { data: null, error: { code: "57014", message: "statement timeout" } };
const success = { data: ["a"], error: null };
const noWait = () => Promise.resolve();

describe("retryOnTimeout", () => {
  it("doesn't repeat a query that works", async () => {
    const query = vi.fn().mockResolvedValue(success);
    await expect(retryOnTimeout(query, noWait)).resolves.toBe(success);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("tries again after a timeout, waiting longer each time", async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce(timeout)
      .mockResolvedValueOnce(timeout)
      .mockResolvedValueOnce(success);
    const waits: number[] = [];
    const wait = (ms: number) => Promise.resolve(waits.push(ms));
    await expect(retryOnTimeout(query, wait)).resolves.toBe(success);
    expect(query).toHaveBeenCalledTimes(3);
    expect(waits).toEqual([1000, 3000]);
  });

  it("gives up after three timeouts and returns the error", async () => {
    const query = vi.fn().mockResolvedValue(timeout);
    await expect(retryOnTimeout(query, noWait)).resolves.toBe(timeout);
    expect(query).toHaveBeenCalledTimes(3);
  });

  it("doesn't repeat a query after any other error", async () => {
    const denied = { data: null, error: { code: "42501", message: "permission denied" } };
    const query = vi.fn().mockResolvedValue(denied);
    await expect(retryOnTimeout(query, noWait)).resolves.toBe(denied);
    expect(query).toHaveBeenCalledTimes(1);
  });
});
