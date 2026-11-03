import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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

  it("notices a renamed Deployment Check job", () => {
    const root = mkdtempSync(join(tmpdir(), "check-config-"));
    try {
      cpSync(".github", join(root, ".github"), { recursive: true });
      const ci = join(root, ".github", "workflows", "ci.yml");
      writeFileSync(ci, readFileSync(ci, "utf8").replace(/^ {2}check:$/m, "  lint-and-test:"));
      expect(checkWorkflows(root).map((p) => p.message)).toEqual([
        'Deployment Check job "check" must exist in exactly one workflow (found 0)',
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
