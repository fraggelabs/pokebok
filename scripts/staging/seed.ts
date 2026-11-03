/**
 * Fills the staging project with the public catalog (cards, sets, artwork tags, holo profiles,
 * illustrator bios, card values) using the same scripts that maintain production. No user data
 * is ever copied: staging users are throwaway test accounts the tests create themselves.
 *
 *   npm run staging:seed                     the whole catalog
 *   npm run staging:seed -- --sets=sv03.5    only some sets (faster; enough for most tests)
 *   npm run staging:seed -- --skip-prices    without card values (one request per card)
 *   npm run staging:seed -- --prices-only --sets=sv03.5   only card values (and exchange rates)
 *
 * The staging guard runs first: the scripts get the staging URL and key explicitly, never
 * production's, whatever `.env.local` or the shell contains.
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { requireStaging } from "../../tests/guard/staging-env";

const args = process.argv.slice(2);
const sets = args.find((a) => a.startsWith("--sets="));
const skipPrices = args.includes("--skip-prices");
const pricesOnly = args.includes("--prices-only");

async function main() {
  const staging = await requireStaging();
  console.log(`Seeding staging project ${staging.ref} with public catalog data.`);

  // Only what the scripts need; production variables from the shell cannot slip through.
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "production",
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    HOME: process.env.HOME,
    USERPROFILE: process.env.USERPROFILE,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
    NEXT_PUBLIC_SUPABASE_URL: staging.url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: staging.publishableKey,
    SUPABASE_SECRET_KEY: staging.secretKey,
  };
  const run = (script: string, ...scriptArgs: string[]) => {
    console.log(`\n> ${script} ${scriptArgs.join(" ")}`);
    const result = spawnSync(process.execPath, ["--import", "tsx", script, ...scriptArgs], {
      env,
      stdio: "inherit",
    });
    if (result.status !== 0) throw new Error(`${script} failed (exit ${result.status})`);
  };

  if (pricesOnly) {
    run("scripts/refresh-prices.ts", ...(sets ? [sets] : []));
    return;
  }
  run("scripts/import-tcgdex.ts", ...(sets ? [sets] : []));
  run("scripts/apply-illustrator-bios.ts");
  // The latest artwork tags (Claude Sonnet, 2026-11-02), as on production.
  const tagFiles = readdirSync("data/tags")
    .filter((f) => f.startsWith("ai-sonnet-"))
    .sort();
  for (const file of tagFiles)
    run("scripts/tagging/import-tags.ts", `--file=data/tags/${file}`, "--source=ai");
  run("scripts/apply-effects.ts");
  if (!skipPrices) run("scripts/refresh-prices.ts", ...(sets ? [sets] : []));
  console.log("\nStaging seeded.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
