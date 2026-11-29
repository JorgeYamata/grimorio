import { describe, expect, it } from "vitest";
import { CURRENT_SCHEMA_VERSION, defaultCharacterData, type Character } from "../models/character";
import { computeStats } from "./characterStats";

function makeCharacter(overrides: Partial<Character> = {}): Character {
  return {
    ...defaultCharacterData(),
    id: "test",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    edition: "2024",
    name: "Prueba",
    classes: [{ name: "Pícara", subclass: "", level: 5, casterType: "none", spellAbility: null }],
    species: "",
    background: "",
    alignment: "",
    abilityScores: { str: 8, dex: 14, con: 12, int: 13, wis: 16, cha: 10 },
    proficiencies: {
      saves: ["dex", "int"],
      skills: [
        { id: "perception", level: "proficient" },
        { id: "stealth", level: "expertise" },
        { id: "history", level: "half" },
      ],
    },
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
    ...overrides,
  };
}

function skillBonus(character: Character, skill: string): number | undefined {
  return computeStats(character).skills.find((stat) => stat.skill === skill)?.bonus;
}

describe("computeStats", () => {
  it("calcula el bonificador por competencia con el nivel total", () => {
    expect(computeStats(makeCharacter()).proficiencyBonus).toBe(3);
  });

  it("suma competencia solo a las salvaciones con competencia", () => {
    const saves = computeStats(makeCharacter()).saves;
    expect(saves.find((save) => save.ability === "dex")?.bonus).toBe(5); // +2 DES +3 comp.
    expect(saves.find((save) => save.ability === "int")?.bonus).toBe(4); // +1 INT +3 comp.
    expect(saves.find((save) => save.ability === "str")?.bonus).toBe(-1); // −1 FUE, sin comp.
  });

  it("aplica competencia, pericia y media competencia a las habilidades", () => {
    const character = makeCharacter();
    expect(skillBonus(character, "perception")).toBe(6); // +3 SAB +3 comp.
    expect(skillBonus(character, "stealth")).toBe(8); // +2 DES +6 pericia
    expect(skillBonus(character, "history")).toBe(2); // +1 INT +1 media comp.
    expect(skillBonus(character, "athletics")).toBe(-1); // −1 FUE, sin comp.
  });

  it("la iniciativa usa el modificador de Destreza", () => {
    expect(computeStats(makeCharacter()).initiative).toBe(2);
  });

  it("la percepción pasiva es 10 + el bonificador de Percepción", () => {
    expect(computeStats(makeCharacter()).passivePerception).toBe(16);

    const withoutProficiency = makeCharacter({ proficiencies: { saves: [], skills: [] } });
    expect(computeStats(withoutProficiency).passivePerception).toBe(13);
  });

  it("sin armadura la CA es 10 + DES", () => {
    expect(computeStats(makeCharacter()).armorClass.value).toBe(12);
  });

  it("calcula CD, ataque y espacios de conjuro de una clériga de nivel 5", () => {
    const cleric = makeCharacter({
      classes: [{ name: "Clériga", subclass: "", level: 5, casterType: "full", spellAbility: "wis" }],
    });
    const spellcasting = computeStats(cleric).spellcasting;

    expect(spellcasting.classes[0]).toMatchObject({ ability: "wis", saveDc: 14, attackBonus: 6 }); // 8 +3 +3 · +3 +3
    expect(spellcasting.slots).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
    expect(spellcasting.pact).toEqual({ count: 0, level: 0 });
  });
});