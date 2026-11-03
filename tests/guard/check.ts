/**
 * Checks that the staging project is configured, approved, awake and accepts its keys.
 * The first step of every staging job; fails loudly (never skips) when staging is paused.
 *
 *   npm run staging:check
 */
import { requireStaging } from "./staging-env";

requireStaging()
  .then((staging) => console.log(`✓ Staging project ${staging.ref} is reachable and its keys are valid.`))
  .catch((error) => {
    console.error(`✗ ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  });
