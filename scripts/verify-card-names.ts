/**
 * Verifies data/card-names.tsv: every name marked "official" must exist as a card name in
 * TCGdex's English card list. Mismatches are printed so they can be corrected or re-marked
 * as "translation".
 *
 *   npm run verify:card-names
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseNameTsv } from "../src/lib/catalog/names";

async function main() {
  const res = await fetch("https://api.tcgdex.net/v2/en/cards");
  if (!res.ok) throw new Error(`TCGdex English card list: HTTP ${res.status}`);
  const englishNames = new Set(
    ((await res.json()) as { name: string }[]).map((c) => c.name.normalize("NFC")),
  );

  const dictionary = parseNameTsv(await readFile(path.join(process.cwd(), "data", "card-names.tsv"), "utf8"));
  const missing: string[] = [];
  let official = 0;
  for (const [ja, { nameEn, source }] of dictionary) {
    if (source !== "official") continue;
    official++;
    if (!englishNames.has(nameEn.normalize("NFC"))) missing.push(`${ja}\t${nameEn}`);
  }
  console.log(`English card names: ${englishNames.size}`);
  console.log(`"official" entries verified: ${official - missing.length}/${official}`);
  if (missing.length) {
    console.log("\nNot found as English card names:");
    for (const line of missing) console.log(`  ${line}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
