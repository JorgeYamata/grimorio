import { describe, expect, it } from "vitest";
import { defaultCombat, defaultSpellcasting, type CharacterClass } from "../../models/character";
import { longRestChanges } from "./rest";

function cleric(level: number): CharacterClass {
  return { name: "Clérigo", subclass: "", level, casterType: "full", spellAbility: "wis", classId: "cleric", hitDie: 8 };
}

describe("longRestChanges", () => {
  it("recupera PG y espacios de conjuro a la vez", () => {
    const result = longRestChanges({
      combat: { ...defaultCombat(), hpMax: 20, hpCurrent: 5 },
      spellcasting: { ...defaultSpellcasting(), slotsUsed: [3, 0, 0, 0, 0, 0, 0, 0, 0] },
      classes: [cleric(4)],
      edition: "2024",
    });

    expect(result.combat.hpCurrent).toBe(20);
    expect(result.spellcasting.slotsUsed[0]).toBe(0);
  });

  it("recupera dados de golpe según la edición", () => {
    const tired = { ...defaultCombat(), hitDiceUsed: { d6: 0, d8: 4, d10: 0, d12: 0 } };
    const base = { combat: tired, spellcasting: defaultSpellcasting(), classes: [cleric(4)] };

    expect(longRestChanges({ ...base, edition: "2014" }).combat.hitDiceUsed.d8).toBe(2); // recupera 2 de 4
    expect(longRestChanges({ ...base, edition: "2024" }).combat.hitDiceUsed.d8).toBe(0); // recupera todos
  });
});