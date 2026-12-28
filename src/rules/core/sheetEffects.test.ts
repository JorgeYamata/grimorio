import { afterEach, describe, expect, it } from "vitest";
import { setCustomSubclasses } from "../../content/customContent";
import { CURRENT_SCHEMA_VERSION, defaultCharacterData, type Character } from "../../models/character";
import type { CustomSubclass } from "../../models/subclass";
import { computeStats } from "../characterStats";
import { classResources, shortRestResources } from "./classFeatures";
import { hpBonusParts } from "./hitPointBonus";

// Subclase del asistente con un efecto de cada tipo, en distintos niveles.
const trueno: CustomSubclass = {
  id: "pack:mis-subclases:2024:senda-del-trueno-ab12",
  edition: "2024",
  classId: "barbarian",
  name: "Senda del Trueno",
  source: "Mis subclases",
  aliases: [],
  intro: "",
  updatedAt: "",
  features: [
    {
      level: 3,
      name: "Golpe atronador",
      description: "",
      effects: [
        { kind: "extraDamage", dice: "1d6", damageType: "thunder", note: "una vez por turno" },
        { kind: "skill", skill: "perception", expertise: true },
        { kind: "save", ability: "wis" },
        { kind: "proficiency", text: "Herramientas de herrero" },
        {
          kind: "resource",
          name: "Furia del trueno",
          uses: "proficiency",
          fixed: 1,
          ability: "wis",
          recharge: "short",
          dice: "2d6",
        },
      ],
    },
    {
      level: 6,
      name: "Piel de tormenta",
      description: "",
      effects: [
        { kind: "bonus", target: "ac", value: 1, addProficiency: false, condition: "always" },
        { kind: "bonus", target: "attack", value: 1, addProficiency: false, condition: "always" },
        { kind: "bonus", target: "damage", value: 2, addProficiency: false, condition: "always" },
        { kind: "bonus", target: "speed", value: 10, addProficiency: false, condition: "armored" },
        { kind: "hp", perLevel: 1 },
        { kind: "spells", spells: ["Ola atronadora"] },
      ],
    },
    {
      level: 10,
      name: "Todavía no",
      description: "",
      effects: [{ kind: "bonus", target: "initiative", value: 5, addProficiency: false, condition: "always" }],
    },
  ],
};

function barbarian(level: number, subclass = "Senda del Trueno"): Character {
  return {
    ...defaultCharacterData(),
    id: "b",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    edition: "2024",
    name: "Grog",
    classes: [
      { name: "Bárbaro", subclass, level, casterType: "none", spellAbility: null, classId: "barbarian", hitDie: 12 },
    ],
    species: "",
    background: "",
    alignment: "",
    abilityScores: { str: 16, dex: 14, con: 14, int: 8, wis: 12, cha: 10 },
    proficiencies: { saves: ["str", "con"], skills: [{ id: "perception", level: "proficient" }] },
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
  };
}

afterEach(() => setCustomSubclasses([]));

describe("la hoja aplica los efectos de las subclases", () => {
  it("competencias, bonos y listas según el nivel de la clase", () => {
    setCustomSubclasses([trueno]);
    const stats = computeStats(barbarian(6));
    const without = computeStats(barbarian(6, ""));
    expect(stats.skills.find((skill) => skill.skill === "perception")).toMatchObject({
      level: "expertise",
      ownLevel: "proficient",
    });
    expect(stats.saves.find((save) => save.ability === "wis")).toMatchObject({ proficient: true, fromFeature: true });
    expect(stats.armorClass.value).toBe(without.armorClass.value + 1);
    expect(stats.attackBonus).toBe(1);
    expect(stats.damageBonus).toBe(2);
    expect(stats.speed).toBe(without.speed); // +10 solo con armadura: no lleva
    expect(stats.initiative).toBe(without.initiative); // el de nivel 10 todavía no
    expect(stats.extraDamage).toEqual([
      { dice: "1d6", damageType: "thunder", note: "una vez por turno", source: "Golpe atronador" },
    ]);
    expect(stats.extraProficiencies).toEqual([{ text: "Herramientas de herrero", source: "Golpe atronador" }]);
    expect(stats.alwaysPrepared).toEqual([{ name: "Ola atronadora", source: "Piel de tormenta" }]);
  });

  it("en nivel 3 solo cuenta lo de nivel 3", () => {
    setCustomSubclasses([trueno]);
    const stats = computeStats(barbarian(3));
    expect(stats.attackBonus).toBe(0);
    expect(stats.extraDamage).toHaveLength(1);
  });

  it("los recursos salen con los de la clase y vuelven con el descanso corto", () => {
    setCustomSubclasses([trueno]);
    const character = barbarian(6);
    const stats = computeStats(character);
    const resources = classResources(character, stats.modifiers, stats.proficiencyBonus);
    const furia = resources.find((status) => status.definition.name === "Furia del trueno");
    expect(furia).toMatchObject({ key: `sub:${trueno.id}:furia-del-trueno`, max: 3, remaining: 3 });
    expect(furia?.definition.actions?.[0].dice).toEqual([[1, "2d6"]]);
    const used = { ...character, resourcesUsed: { [furia!.key]: 2 } };
    expect(shortRestResources(used)[furia!.key]).toBe(0);
  });

  it("PG por nivel de la clase", () => {
    setCustomSubclasses([trueno]);
    expect(hpBonusParts(barbarian(6))).toContainEqual({ source: "Piel de tormenta", amount: 6 });
    expect(hpBonusParts(barbarian(5))).toEqual([]);
  });
});
