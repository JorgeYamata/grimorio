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
    classes: [{ name: "Pícara", subclass: "", level: 5, casterType: "none", spellAbility: null, classId: null, hitDie: 8 }],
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
      classes: [{ name: "Clériga", subclass: "", level: 5, casterType: "full", spellAbility: "wis", classId: "cleric", hitDie: 8 }],
    });
    const spellcasting = computeStats(cleric).spellcasting;

    expect(spellcasting.classes[0]).toMatchObject({ ability: "wis", saveDc: 14, attackBonus: 6 }); // 8 +3 +3 · +3 +3
    expect(spellcasting.slots).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
    expect(spellcasting.pact).toEqual({ count: 0, level: 0 });
  });

  it("usa la puntuación final (base + aumentos) para los modificadores", () => {
    const character = makeCharacter({
      abilityBonuses: [{ id: "b1", ability: "dex", value: 2, source: "Raza: Alto elfo" }],
    });
    const stats = computeStats(character);
    expect(stats.abilityScores.dex).toBe(16);
    expect(stats.modifiers.dex).toBe(3);
    expect(stats.initiative).toBe(3);
  });

  it("aplica los efectos de las dotes: Alerta suma competencia a la iniciativa", () => {
    const character = makeCharacter({
      feats: [
        {
          id: "f1",
          featId: "srd521:alert",
          name: "Alerta",
          category: "origin",
          source: "Trasfondo: Criminal",
          description: "",
          effects: [{ target: "initiative", value: 0, addProficiency: true, condition: "always" }],
          sheetEffects: [],
        },
      ],
    });
    expect(computeStats(character).initiative).toBe(5); // +2 DES +3 competencia
  });

  it("aplica la Defensa sin armadura del bárbaro: 10 + DES + CON", () => {
    const barbarian = makeCharacter({
      classes: [
        { name: "Bárbaro", subclass: "", level: 5, casterType: "none", spellAbility: null, classId: "barbarian", hitDie: 12 },
      ],
      abilityScores: { str: 16, dex: 14, con: 16, int: 8, wis: 10, cha: 10 },
    });
    expect(computeStats(barbarian).armorClass.value).toBe(15); // 10 +2 +3
  });

  it("cuenta los dados de golpe y avisa cuando la experiencia alcanza para subir de nivel", () => {
    const character = makeCharacter({ xp: 6500 }); // XP de nivel 5; la pícara es nivel 5
    expect(computeStats(character).hitDice.totals.d8).toBe(5);
    expect(computeStats(character).experience.canLevelUp).toBe(false);
    expect(computeStats({ ...character, xp: 14000 }).experience.canLevelUp).toBe(true);
    expect(computeStats({ ...character, xp: 14000, levelMode: "milestone" }).experience.canLevelUp).toBe(false);
  });
});
