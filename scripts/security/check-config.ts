/**
 * Security configuration checks for the repository (run in CI by .github/workflows/security.yml,
 * and as a unit test). Each rule guards a decision documented in docs/security.md:
 *
 *   - GitHub Actions: no pull_request_target, least-privilege permissions, actions pinned to a
 *     commit SHA, the production secret key only in the scheduled production jobs, and staging
 *     secrets only in the staging job; the jobs Vercel Deployment Checks require keep their names.
 *   - Secrets: nothing secret behind a NEXT_PUBLIC_ name; the admin (secret key) client only in
 *     server code; .env files ignored by git.
 *   - Tests: every test setup that reaches a database goes through the staging guard and never
 *     reads .env.local.
 *
 *   npm run security:config
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export type Problem = { file: string; message: string };

/** Workflows that may use the production secret key (scheduled jobs on the default branch). */
const PRODUCTION_SECRET_WORKFLOWS = ["backup.yml", "prices.yml"];
/** The only workflow that may use staging secrets. */
const STAGING_SECRET_WORKFLOWS = ["staging-tests.yml"];
/**
 * GitHub jobs that Vercel Deployment Checks require before a production deployment goes live.
 * Vercel matches them by job name: renaming one, or reusing a name in another workflow, breaks
 * the gate (docs/security.md, "Before production: Deployment Checks").
 */
export const DEPLOYMENT_CHECK_JOBS = ["check", "static", "staging-rls"];

function walk(dir: string, filter: (path: string) => boolean): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (
      ["node_modules", ".next", ".git", "coverage", "test-results", "playwright-report", ".cache"].includes(
        name,
      )
    )
      continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...walk(path, filter));
    else if (filter(path)) out.push(path);
  }
  return out;
}

export function checkWorkflows(root = "."): Problem[] {
  const problems: Problem[] = [];
  const dir = join(root, ".github", "workflows");
  const jobs: string[] = [];
  for (const name of readdirSync(dir).filter((n) => /\.ya?ml$/.test(n))) {
    const file = join(dir, name);
    const text = readFileSync(file, "utf8");
    const add = (message: string) => problems.push({ file, message });
    const jobsBlock = text.split(/^jobs:\s*$/m)[1] ?? "";
    jobs.push(...[...jobsBlock.matchAll(/^ {2}([A-Za-z0-9_-]+):\s*$/gm)].map((m) => m[1]));

    if (/pull_request_target/.test(text))
      add("uses pull_request_target, which runs untrusted code with the repository's secrets");
    if (!/^permissions:/m.test(text)) add("has no top-level `permissions:` (least privilege)");
    if (/permissions:\s*write-all/.test(text) || /^\s+contents:\s*write/m.test(text))
      add("asks for write permissions");

    for (const match of text.matchAll(/uses:\s*([^\s#]+)/g)) {
      const ref = match[1];
      if (ref.startsWith("./") || ref.startsWith("docker://")) continue;
      if (!/@[0-9a-f]{40}$/.test(ref)) add(`action ${ref} is not pinned to a commit SHA`);
    }

    const secrets = [...text.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((m) => m[1]);
    if (secrets.includes("SUPABASE_SECRET_KEY") && !PRODUCTION_SECRET_WORKFLOWS.includes(name))
      add("uses the production secret key outside the scheduled production jobs");
    if (secrets.some((s) => s.startsWith("STAGING_")) && !STAGING_SECRET_WORKFLOWS.includes(name))
      add("uses staging secrets outside staging-tests.yml");
    if (STAGING_SECRET_WORKFLOWS.includes(name)) {
      const foreign = secrets.filter((s) => !s.startsWith("STAGING_") && s !== "GITHUB_TOKEN");
      if (foreign.length)
        add(`staging workflow uses non-staging secrets: ${[...new Set(foreign)].join(", ")}`);
      if (/^\s+pull_request:/m.test(text) || /^on:\s*\[?.*pull_request/m.test(text))
        add("staging workflow must not run for pull requests (forks could reach staging secrets)");
    }
  }
  for (const job of DEPLOYMENT_CHECK_JOBS) {
    const count = jobs.filter((j) => j === job).length;
    if (count !== 1)
      problems.push({
        file: dir,
        message: `Deployment Check job "${job}" must exist in exactly one workflow (found ${count})`,
      });
  }
  return problems;
}

export function checkSecrets(root = "."): Problem[] {
  const problems: Problem[] = [];
  const sources = walk(root, (p) => /\.(ts|tsx|mts|mjs|js)$/.test(p) || p.endsWith(".env.example"));
  for (const file of sources) {
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(
      /NEXT_PUBLIC_[A-Z0-9_]*(SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|TOKEN)[A-Z0-9_]*/g,
    ))
      problems.push({ file, message: `${match[0]} would expose a secret to every browser` });
    const usesAdmin = /from ["']@\/lib\/supabase\/admin["']/.test(text);
    if (usesAdmin && /^\s*["']use client["']/m.test(text))
      problems.push({ file, message: "a Client Component imports the secret-key (admin) client" });
  }
  const admin = readFileSync(join(root, "src/lib/supabase/admin.ts"), "utf8");
  if (!/import "server-only"/.test(admin))
    problems.push({ file: "src/lib/supabase/admin.ts", message: 'must import "server-only"' });
  const gitignore = readFileSync(join(root, ".gitignore"), "utf8");
  if (!/^\.env\*$/m.test(gitignore) || !/^!\.env\.example$/m.test(gitignore))
    problems.push({ file: ".gitignore", message: "must ignore every .env file except .env.example" });
  return problems;
}

/** `.env.local` as a string literal (a path being read), not in a comment. */
const READS_ENV_LOCAL = /["'`]\.env\.local["'`]/;

export function checkTestIsolation(root = "."): Problem[] {
  const problems: Problem[] = [];
  for (const file of ["playwright.config.ts", "vitest.integration.config.mts"]) {
    const text = readFileSync(join(root, file), "utf8");
    if (!/stagingEnv\(\)/.test(text))
      problems.push({ file, message: "does not go through the staging guard" });
    if (READS_ENV_LOCAL.test(text) || /loadEnv(File)?\(/.test(text))
      problems.push({ file, message: "reads .env.local (production) or loads env files itself" });
  }
  const setup = readFileSync(join(root, "e2e/global-setup.ts"), "utf8");
  if (!/requireStaging\(\)/.test(setup))
    problems.push({ file: "e2e/global-setup.ts", message: "does not check the staging keys" });
  const testFiles = [
    ...walk(join(root, "tests/integration"), (p) => p.endsWith(".integration.test.ts")),
    ...walk(join(root, "e2e"), (p) => p.endsWith(".ts")),
  ];
  for (const file of testFiles) {
    const text = readFileSync(file, "utf8");
    const makesClient = /createClient\(/.test(text);
    if (makesClient && !/assertStagingUrl\(/.test(text))
      problems.push({ file, message: "creates a Supabase client without assertStagingUrl()" });
    if (READS_ENV_LOCAL.test(text) || /loadEnvFile\(/.test(text))
      problems.push({ file, message: "reads .env.local (production)" });
  }
  return problems;
}

export function checkAll(root = "."): Problem[] {
  return [...checkWorkflows(root), ...checkSecrets(root), ...checkTestIsolation(root)];
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/security/check-config.ts")) {
  const problems = checkAll();
  for (const p of problems) console.error(`✗ ${p.file}: ${p.message}`);
  if (problems.length) {
    console.error(`\n${problems.length} security configuration problem(s).`);
    process.exit(1);
  }
  console.log("✓ Security configuration checks passed.");
}
