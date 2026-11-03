import { requireStaging } from "./staging-env";

/** Runs once before any integration test; a rejected promise aborts the whole run. */
export default async function setup() {
  const staging = await requireStaging();
  console.log(`Staging guard: OK, using staging project ${staging.ref}.`);
}
