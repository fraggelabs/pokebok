/**
 * Builds the site and serves it on http://localhost:3100, wired to the staging project only (for
 * the ZAP scan in .github/workflows/staging-tests.yml, or to try staging locally).
 *
 *   npm run staging:serve
 */
import { spawnSync } from "node:child_process";
import { stagingServerEnv, TURNSTILE_TEST_SITE_KEY } from "../../tests/guard/server-env";
import { requireStaging } from "../../tests/guard/staging-env";

const PORT = 3100;

async function main() {
  const staging = await requireStaging();
  const env = { ...process.env, ...stagingServerEnv(staging, PORT, TURNSTILE_TEST_SITE_KEY) };
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const build = spawnSync(npm, ["run", "build"], {
    env,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (build.status !== 0) process.exit(build.status ?? 1);
  console.log(`Serving staging build on http://localhost:${PORT} (project ${staging.ref}).`);
  spawnSync(npm, ["run", "start", "--", "--port", String(PORT)], {
    env,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
