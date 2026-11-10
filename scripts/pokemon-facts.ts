/**
 * Downloads plain facts about every Pokémon species from PokéAPI's open data (the CSV files of
 * github.com/PokeAPI/pokeapi, the same source as the species names in the import) and writes them
 * to data/pokemon-facts.json, keyed by Pokédex number. Run again when new species are released.
 *
 *   npm run pokemon:facts
 */
import { writeFile } from "node:fs/promises";
import { parseCsvLine } from "../src/lib/import/tcgdex";
import { romanGeneration, type PokemonFacts } from "../src/lib/catalog/pokemon-facts";

const BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv";
const ENGLISH = "9";

async function csv(name: string): Promise<string[][]> {
  const res = await fetch(`${BASE}/${name}.csv`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to download ${name}.csv (${res.status})`);
  return (await res.text()).split(/\r?\n/).slice(1).filter(Boolean).map(parseCsvLine);
}

async function main() {
  const [species, speciesNames, pokemon, pokemonTypes, typeNames] = await Promise.all([
    csv("pokemon_species"),
    csv("pokemon_species_names"),
    csv("pokemon"),
    csv("pokemon_types"),
    csv("type_names"),
  ]);

  const category = new Map<string, string>();
  for (const [id, lang, , genus] of speciesNames) if (lang === ENGLISH && genus) category.set(id, genus);

  const typeName = new Map<string, string>();
  for (const [id, lang, name] of typeNames) if (lang === ENGLISH && name) typeName.set(id, name);

  // The default form of each species carries its height, weight and types.
  const defaultForm = new Map<string, { id: string; height: number; weight: number }>();
  for (const [id, , speciesId, height, weight, , , isDefault] of pokemon)
    if (isDefault === "1") defaultForm.set(speciesId, { id, height: Number(height), weight: Number(weight) });

  const types = new Map<string, { slot: number; name: string }[]>();
  for (const [pokemonId, typeId, slot] of pokemonTypes) {
    const name = typeName.get(typeId);
    if (!name) continue;
    types.set(pokemonId, [...(types.get(pokemonId) ?? []), { slot: Number(slot), name }]);
  }

  const out: Record<string, PokemonFacts> = {};
  for (const row of species) {
    const [id, , generationId] = row;
    const legendary = row[16] === "1";
    const mythical = row[17] === "1";
    const form = defaultForm.get(id);
    out[id] = {
      category: category.get(id) ?? null,
      types: form ? (types.get(form.id) ?? []).sort((a, b) => a.slot - b.slot).map((t) => t.name) : [],
      generation: romanGeneration(Number(generationId)),
      // PokéAPI gives decimetres and hectograms.
      heightM: form && form.height > 0 ? form.height / 10 : null,
      weightKg: form && form.weight > 0 ? form.weight / 10 : null,
      legendary,
      mythical,
    };
  }

  const count = Object.keys(out).length;
  if (count < 1000) throw new Error(`Only ${count} species: the download looks incomplete`);
  await writeFile("data/pokemon-facts.json", JSON.stringify(out) + "\n");
  console.log(`${count} species written to data/pokemon-facts.json.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
