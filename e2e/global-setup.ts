import { requireStaging } from "../tests/guard/staging-env";

/** Runs once before any test (and before the browser opens); a throw aborts the run. */
export default async function globalSetup() {
  const staging = await requireStaging();
  console.log(`Staging guard: OK, using staging project ${staging.ref}.`);
}
