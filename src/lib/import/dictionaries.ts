import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseNameTsv, type NameDictionary } from "@/lib/catalog/names";

/**
 * The curated English name files in data/. On Vercel they are bundled with the cron function
 * via outputFileTracingIncludes in next.config.ts.
 */
export async function loadNameDictionaries(): Promise<{
  setNames: NameDictionary;
  cardNames: NameDictionary;
}> {
  const dir = path.join(process.cwd(), "data");
  const [setNames, cardNames] = await Promise.all([
    readFile(path.join(dir, "set-names.tsv"), "utf8"),
    readFile(path.join(dir, "card-names.tsv"), "utf8"),
  ]);
  return { setNames: parseNameTsv(setNames), cardNames: parseNameTsv(cardNames) };
}
