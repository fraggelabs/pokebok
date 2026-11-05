import { describe, expect, it } from "vitest";
import { groupEffectChanges, type EffectChange } from "./apply-effects";

const change = (id: string, setId: string, to: string): EffectChange => ({
  id,
  name: id,
  setId,
  rarityCode: "rare",
  from: "holo-classic",
  to,
});

describe("groupEffectChanges", () => {
  it("groups by set, rarity and effect, in set order", () => {
    const groups = groupEffectChanges([
      change("b-1", "b", "gold"),
      change("a-1", "a", "holo-full"),
      change("a-2", "a", "holo-full"),
      change("a-3", "a", "gold"),
    ]);
    expect(groups.map((g) => [g.setId, g.to, g.cards.length])).toEqual([
      ["a", "gold", 1],
      ["a", "holo-full", 2],
      ["b", "gold", 1],
    ]);
  });

  it("gives nothing for no changes", () => {
    expect(groupEffectChanges([])).toEqual([]);
  });
});
