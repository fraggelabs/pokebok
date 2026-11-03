import { describe, expect, it } from "vitest";
import { checkSecrets, checkTestIsolation, checkWorkflows } from "./check-config";

// The repository itself must pass every rule (scripts/security/check-config.ts explains them).
describe("security configuration", () => {
  it("GitHub Actions workflows follow the rules", () => {
    expect(checkWorkflows()).toEqual([]);
  });

  it("no secret is exposed to the browser", () => {
    expect(checkSecrets()).toEqual([]);
  });

  it("database tests can only reach staging", () => {
    expect(checkTestIsolation()).toEqual([]);
  });
});
