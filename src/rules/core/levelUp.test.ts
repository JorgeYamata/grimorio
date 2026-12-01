import { describe, expect, it } from "vitest";
import { findClass, findFeat } from "../../content/characterOptions";
import { CURRENT_SCHEMA_VERSION, defaultCharacterData, type Character } from "../../models/character";
import { applyLevelUp, hitPointGain, levelUpFeatures, validateAbilityImprovement } from "./levelUp";

function makeFighter(): Character {
  return {
    ...defaultCharacterData(),
    id: "test",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    edition: "2024",
    name: "Brannok",
    classes: [
      { name: "Guerrero", subclass: "", level: 3, casterType: "none", spellAbility: null, classId: "fighter", hitDie: 10 },
    ],
    species: "",
    background: "",
    alignment: "",
    abilityScores: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 13 },
    combat: { ...defaultCharacterData().combat, hpMax: 28, hpCurrent: 20 },
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
  };
}

let counter = 0;
const newId = () => `id${++counter}`;

describe("levelUpFeatures", () => {
  const fighter2024 = findClass("2024", "fighter");
  const cleric2014 = findClass("2014", "cleric");

  it("el guerrero tiene mejora de característica en el nivel 6", () => {
    expect(levelUpFeatures(fighter2024, 6, "2024").abilityImprovement).toBe(true);
    expect(levelUpFeatures(fighter2024, 5, "2024").abilityImprovement).toBe(false);
  });

  it("en 2024 el nivel 19 da un don épico en lugar de mejora", () => {
    expect(levelUpFeatures(fighter2024, 19, "2024")).toMatchObject({ epicBoon: true, abilityImprovement: false });
  });

  it("una clase personalizada usa los niveles de mejora estándar", () => {
    expect(levelUpFeatures(undefined, 8, "2024").abilityImprovement).toBe(true);
    expect(levelUpFeatures(undefined, 7, "2024").abilityImprovement).toBe(false);
    expect(levelUpFeatures(undefined, 19, "2024").epicBoon).toBe(true);
    expect(levelUpFeatures(undefined, 3, "2024").subclass).toBe(false);
  });

  it("el clérigo elige subclase en nivel 1 (2014) y en nivel 3 (2024)", () => {
    expect(levelUpFeatures(cleric2014, 1, "2014").subclass).toBe(true);
    expect(levelUpFeatures(findClass("2024", "cleric"), 3, "2024").subclass).toBe(true);
  });
});

describe("hitPointGain y validateAbilityImprovement", () => {
  it("los PG ganados son dado + CON, mínimo 1", () => {
    expect(hitPointGain(6, 2)).toBe(8);
    expect(hitPointGain(1, -3)).toBe(1);
  });

  it("acepta +2 a una o +1 a dos, sin pasar de 20", () => {
    const scores = { str: 19, dex: 12, con: 14, int: 10, wis: 10, cha: 13 };
    expect(validateAbilityImprovement([{ ability: "con", value: 2 }], scores)).toBeNull();
    expect(validateAbilityImprovement([{ ability: "str", value: 2 }], scores)).not.toBeNull(); // 21
    expect(
      validateAbilityImprovement(
        [
          { ability: "str", value: 1 },
          { ability: "dex", value: 1 },
        ],
        scores,
      ),
    ).toBeNull();
    expect(validateAbilityImprovement([{ ability: "dex", value: 1 }], scores)).not.toBeNull(); // solo 1 punto
  });
});

describe("applyLevelUp", () => {
  it("sube una clase existente y suma los PG", () => {
    const result = applyLevelUp(
      makeFighter(),
      { target: { kind: "existing", classIndex: 0 }, hpGain: 8, abilityIncreases: [], feat: null, subclass: null },
      newId,
    );
    expect(result.classes[0].level).toBe(4);
    expect(result.combat).toMatchObject({ hpMax: 36, hpCurrent: 28 });
  });

  it("guarda la mejora de característica con su fuente", () => {
    const result = applyLevelUp(
      makeFighter(),
      {
        target: { kind: "existing", classIndex: 0 },
        hpGain: 8,
        abilityIncreases: [{ ability: "str", value: 2 }],
        feat: null,
        subclass: null,
      },
      newId,
    );
    expect(result.abilityBonuses).toEqual([
      expect.objectContaining({ ability: "str", value: 2, source: "Nivel 4 (Guerrero)" }),
    ]);
  });

  it("agrega una clase nueva (multiclase) con los datos del catálogo", () => {
    const result = applyLevelUp(
      makeFighter(),
      {
        target: { kind: "new", classId: "paladin" },
        hpGain: 8,
        abilityIncreases: [],
        feat: findFeat("srd521:fighting-style-defense") ?? null,
        subclass: null,
      },
      newId,
    );
    expect(result.classes[1]).toMatchObject({
      name: "Paladín",
      level: 1,
      casterType: "half",
      spellAbility: "cha",
      hitDie: 10,
    });
    expect(result.feats[0]).toMatchObject({ name: "Estilo de combate: Defensa", source: "Nivel 1 (Paladín)" });
  });

  it("no agrega dos veces la misma clase", () => {
    expect(() =>
      applyLevelUp(makeFighter(), {
        target: { kind: "new", classId: "fighter" },
        hpGain: 6,
        abilityIncreases: [],
        feat: null,
        subclass: null,
      }),
    ).toThrow();
  });
});
