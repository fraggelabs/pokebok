/**
 * English names for Japanese cards. Pokémon card names are built from the
 * species names (by Pokédex number) plus known prefixes and suffixes; trainer
 * and energy names come from a curated dictionary. Anything that cannot be
 * translated with confidence returns null rather than a guess.
 */

export type NameSource = "official" | "community" | "translation" | "auto" | "untranslated";

export type TranslatedName = { nameEn: string | null; source: NameSource };

export type Species = { dexId: number; nameEn: string; nameJa: string };

export type NameDictionary = Map<string, { nameEn: string; source: NameSource }>;

const JAPANESE = /[぀-ヿ㐀-鿿ｦ-ﾟ]/;

export function normalizeJa(text: string): string {
  return text.normalize("NFKC").trim();
}

export function hasJapanese(text: string): boolean {
  return JAPANESE.test(text);
}

/** Parses a TSV of `name_ja \t name_en \t source` (lines starting with # are comments). */
export function parseNameTsv(tsv: string): NameDictionary {
  const map: NameDictionary = new Map();
  for (const line of tsv.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [ja, en, source = "translation"] = line.split("\t");
    if (!ja || !en) throw new Error(`Malformed name line: ${line}`);
    map.set(normalizeJa(ja), { nameEn: en.trim(), source: source.trim() as NameSource });
  }
  return map;
}

// Order matters: longer tokens first so "VSTAR" is not read as "V" + "STAR".
const SUFFIXES: [string, string][] = [
  ["Xex", " X ex"],
  ["Yex", " Y ex"],
  ["XEX", " X-EX"],
  ["YEX", " Y-EX"],
  ["V-UNION", " V-UNION"],
  ["VSTAR", " VSTAR"],
  ["VMAX", " VMAX"],
  ["BREAK", " BREAK"],
  ["LV.X", " LV.X"],
  ["GX", "-GX"],
  ["EX", "-EX"],
  ["ex", " ex"],
  ["V", " V"],
  ["◇", " ◇"],
  ["☆", " ☆"],
];

const PREFIXES: [string, string][] = [
  ["ロケット団の", "Team Rocket's "],
  ["かがやく", "Radiant "],
  ["ひかる", "Shining "],
  ["わるい", "Dark "],
  ["やさしい", "Light "],
  ["ゲンシ", "Primal "],
  ["メガ", "Mega "],
  ["アローラ", "Alolan "],
  ["ガラル", "Galarian "],
  ["ヒスイ", "Hisuian "],
  ["パルデア", "Paldean "],
  ["M", "M "],
];

// "<Trainer>の<Pokémon>" ownership prefixes, mostly Gym Leaders and SV "Trainer's Pokémon".
const OWNERS: [string, string][] = [
  ["タケシ", "Brock"],
  ["カスミ", "Misty"],
  ["マチス", "Lt. Surge"],
  ["エリカ", "Erika"],
  ["ナツメ", "Sabrina"],
  ["キョウ", "Koga"],
  ["カツラ", "Blaine"],
  ["サカキ", "Giovanni"],
  ["リーリエ", "Lillie"],
  ["ナンジャモ", "Iono"],
  ["ホップ", "Hop"],
  ["マリィ", "Marnie"],
  ["ダイゴ", "Steven"],
  ["シロナ", "Cynthia"],
  ["N", "N"],
  ["ヒビキ", "Ethan"],
  ["アセロラ", "Acerola"],
  ["ペパー", "Arven"],
];

const ENERGY_TYPES: Record<string, string> = {
  草: "Grass",
  炎: "Fire",
  水: "Water",
  雷: "Lightning",
  超: "Psychic",
  闘: "Fighting",
  悪: "Darkness",
  鋼: "Metal",
  フェアリー: "Fairy",
};

export function translatePokemonName(nameJa: string, species: Species[]): TranslatedName {
  if (species.length === 0) return { nameEn: null, source: "untranslated" };
  let rest = normalizeJa(nameJa);

  let owner = "";
  for (const [ja, en] of OWNERS) {
    if (rest.startsWith(`${ja}の`)) {
      owner = `${en}'s `;
      rest = rest.slice(ja.length + 1);
      break;
    }
  }

  // Replace each species name (longest first, e.g. "リザードン" before "リザード").
  const parts: string[] = [];
  const sorted = [...species].sort((a, b) => b.nameJa.length - a.nameJa.length);
  let matched = 0;
  let out = rest;
  for (const s of sorted) {
    const ja = normalizeJa(s.nameJa);
    const idx = out.indexOf(ja);
    if (idx === -1) continue;
    const token = `\u0000${matched}\u0000`;
    out = out.slice(0, idx) + token + out.slice(idx + ja.length);
    parts[matched] = s.nameEn;
    matched++;
  }
  if (matched === 0) return { nameEn: null, source: "untranslated" };

  // Prefix in front of the first species token.
  let prefix = "";
  const firstToken = out.indexOf("\u0000");
  const head = out.slice(0, firstToken).trim();
  if (head) {
    const found = PREFIXES.find(([ja]) => head === ja);
    if (!found) return { nameEn: null, source: "untranslated" };
    prefix = found[1];
    out = out.slice(firstToken);
  }

  // TAG TEAM names join species with "&".
  out = out.replace(/\u0000&\u0000/g, "\u0000 & \u0000");

  // Suffix after the last species token.
  const lastEnd = out.lastIndexOf("\u0000") + 1;
  const tail = out.slice(lastEnd);
  let suffix = "";
  if (tail) {
    const found = SUFFIXES.find(([ja]) => tail === ja);
    if (!found) return { nameEn: null, source: "untranslated" };
    suffix = found[1];
    out = out.slice(0, lastEnd);
  }

  const body = out.replace(/\u0000(\d+)\u0000/g, (_, i: string) => parts[Number(i)]);
  if (hasJapanese(body)) return { nameEn: null, source: "untranslated" };
  return { nameEn: `${owner}${prefix}${body}${suffix}`, source: "auto" };
}

/**
 * Finds the species named in a card name when the source has no Pokédex
 * number. Scans left to right taking the longest species name at each
 * position, so "ミュウツー" is Mewtwo and not Mew.
 */
export function findSpeciesInName(nameJa: string, allSpecies: Species[]): Species[] {
  const name = normalizeJa(nameJa);
  const byLength = [...allSpecies].sort((a, b) => b.nameJa.length - a.nameJa.length);
  const found: Species[] = [];
  for (let i = 0; i < name.length;) {
    const match = byLength.find((s) => name.startsWith(normalizeJa(s.nameJa), i));
    if (match) {
      found.push(match);
      i += normalizeJa(match.nameJa).length;
    } else i++;
  }
  return found;
}

export function translateEnergyName(nameJa: string): TranslatedName {
  const name = normalizeJa(nameJa);
  const basic = name.match(/^基本(.+)エネルギー$/);
  if (basic && ENERGY_TYPES[basic[1]]) {
    return { nameEn: `Basic ${ENERGY_TYPES[basic[1]]} Energy`, source: "official" };
  }
  return { nameEn: null, source: "untranslated" };
}

export function translateCardName(input: {
  nameJa: string;
  category: "pokemon" | "trainer" | "energy";
  species: Species[];
  dictionary: NameDictionary;
}): TranslatedName {
  const curated = input.dictionary.get(normalizeJa(input.nameJa));
  if (curated) return curated;
  if (input.category === "pokemon") return translatePokemonName(input.nameJa, input.species);
  if (input.category === "energy") return translateEnergyName(input.nameJa);
  return { nameEn: null, source: "untranslated" };
}

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/♀/g, "-f")
    .replace(/♂/g, "-m")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Numeric part of a card number for natural ordering ("006" → 6, "SV-P 012" → 12). */
export function sortNumber(localId: string): number | null {
  const match = localId.match(/\d+/);
  return match ? Number(match[0]) : null;
}
