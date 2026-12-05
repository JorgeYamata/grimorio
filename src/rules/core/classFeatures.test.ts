import { describe, expect, it } from "vitest";
import { ALL_PROGRESSIONS, type UsesRule } from "../../content/srd/classFeatures";
import { CLASSES } from "../../content/srd/classes";
import type { Ability, CharacterClass } from "../../models/character";
import {
  changeResourceUse,
  classFeatureGroups,
  classResources,
  featuresAtLevel,
  planResourceAction,
  resourceMax,
  shortRestResources,
} from "./classFeatures";

const mods = (overrides: Partial<Record<Ability, number>> = {}): Record<Ability, number> => ({
  str: 0,
  dex: 0,
  con: 0,
  int: 0,
  wis: 0,
  cha: 0,
  ...overrides,
});

const cls = (classId: string, level: number, name = classId): CharacterClass =>
  ({ classId, name, level, subclass: "", hitDie: 10, casterType: "none", spellAbility: null }) as CharacterClass;

describe("datos de rasgos", () => {
  it("cada clase del catálogo tiene rasgos en las dos ediciones", () => {
    for (const definition of CLASSES) {
      const progression = ALL_PROGRESSIONS.find(
        (entry) => entry.classId === definition.id && entry.edition === definition.edition,
      );
      expect(progression, `${definition.id} ${definition.edition}`).toBeDefined();
    }
  });

  it("la subclase llega en el nivel que dice la clase", () => {
    for (const definition of CLASSES) {
      const first = ALL_PROGRESSIONS.find(
        (entry) => entry.classId === definition.id && entry.edition === definition.edition,
      )!.features.find((feature) => feature.subclass);
      expect(first?.level, `${definition.id} ${definition.edition}`).toBe(definition.subclassLevel);
    }
  });

  it("los niveles van de 1 a 20 y los ids de recurso no se repiten", () => {
    for (const progression of ALL_PROGRESSIONS) {
      for (const feature of progression.features) {
        expect(feature.level).toBeGreaterThanOrEqual(1);
        expect(feature.level).toBeLessThanOrEqual(20);
      }
      const ids = progression.resources.map((resource) => resource.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe("usos de los recursos", () => {
  it("por tabla, por nivel y por característica", () => {
    const rage: UsesRule = {
      kind: "table",
      table: [
        [1, 2],
        [3, 3],
        [6, 4],
      ],
    };
    expect(resourceMax(rage, 1, mods())).toBe(2);
    expect(resourceMax(rage, 5, mods())).toBe(3);
    expect(resourceMax({ kind: "perLevel", from: 2 }, 1, mods())).toBe(0);
    expect(resourceMax({ kind: "perLevel", from: 2 }, 7, mods())).toBe(7);
    expect(resourceMax({ kind: "perLevel", from: 1, times: 5 }, 4, mods())).toBe(20);
    expect(resourceMax({ kind: "ability", ability: "cha", min: 1 }, 1, mods({ cha: -1 }))).toBe(1);
    expect(resourceMax({ kind: "ability", ability: "cha", plus: 1 }, 1, mods({ cha: 3 }))).toBe(4);
    expect(resourceMax({ kind: "ability", ability: "cha", from: 14 }, 13, mods({ cha: 3 }))).toBe(0);
  });

  it("un guerrero 2024 de nivel 5 tiene Tomar aliento y Oleada de acción", () => {
    const resources = classResources(
      { classes: [cls("fighter", 5, "Guerrero")], edition: "2024", resourcesUsed: { "fighter:secondWind": 1 } },
      mods(),
    );
    expect(resources.map((resource) => [resource.definition.name, resource.max, resource.remaining])).toEqual([
      ["Tomar aliento", 3, 2],
      ["Oleada de acción", 1, 1],
    ]);
  });

  it("gastar y recuperar no se sale de 0…máximo", () => {
    const status = { key: "fighter:actionSurge", max: 1, used: 1 };
    expect(changeResourceUse({}, status, 1)).toEqual({ "fighter:actionSurge": 1 });
    expect(changeResourceUse({}, { ...status, used: 0 }, -1)).toEqual({ "fighter:actionSurge": 0 });
  });
});

describe("descanso corto", () => {
  it("recupera todo lo de descanso corto, uno de los de 'uno por descanso' y nada de los de largo", () => {
    const next = shortRestResources({
      classes: [cls("fighter", 9), cls("barbarian", 3)],
      edition: "2024",
      resourcesUsed: {
        "fighter:actionSurge": 1,
        "fighter:secondWind": 3,
        "fighter:indomitable": 1,
        "barbarian:rage": 2,
      },
    });
    expect(next).toEqual({
      "fighter:actionSurge": 0,
      "fighter:secondWind": 2,
      "fighter:indomitable": 1,
      "barbarian:rage": 1,
    });
  });

  it("la Inspiración bárdica vuelve con descanso corto desde el nivel 5", () => {
    const used = { "bard:inspiration": 2 };
    expect(shortRestResources({ classes: [cls("bard", 4)], edition: "2014", resourcesUsed: used })).toEqual(used);
    expect(shortRestResources({ classes: [cls("bard", 5)], edition: "2014", resourcesUsed: used })).toEqual({
      "bard:inspiration": 0,
    });
  });
});

describe("rasgos por nivel", () => {
  it("muestra los rasgos obtenidos y los del siguiente nivel", () => {
    const [group] = classFeatureGroups([cls("fighter", 4, "Guerrero")], "2014");
    expect(group.features.map((feature) => feature.name)).toEqual([
      "Estilo de combate",
      "Tomar aliento",
      "Oleada de acción",
      "Subclase",
    ]);
    expect(group.upcoming.map((feature) => feature.name)).toEqual(["Ataque adicional"]);
  });

  it("las clases escritas a mano no tienen rasgos", () => {
    expect(
      classFeatureGroups(
        [cls("", 3)].map((entry) => ({ ...entry, classId: null })),
        "2014",
      ),
    ).toEqual([]);
  });

  it("rasgos nuevos al subir de nivel", () => {
    expect(featuresAtLevel("rogue", "2024", 5).map((feature) => feature.name)).toEqual([
      "Golpe astuto",
      "Esquiva asombrosa",
    ]);
  });
});

describe("botones de recursos", () => {
  const clericChannel = () =>
    classResources(
      { classes: [{ ...cls("cleric", 11, "Clérigo"), spellAbility: "wis" }], edition: "2024", resourcesUsed: {} },
      mods({ wis: 4 }),
    ).find((status) => status.definition.id === "channel")!;

  it("Chispa divina tira 2d8 + SAB en nivel 11 y da la CD de Constitución", () => {
    const status = clericChannel();
    const spark = status.definition.actions!.find((action) => action.label === "Chispa divina")!;
    expect(planResourceAction(spark, status, mods({ wis: 4 }), 4)).toEqual({
      formula: "2d8+4",
      die: null,
      save: { ability: "con", dc: 16 },
    });
  });

  it("Expulsar muertos vivientes solo da la CD de Sabiduría", () => {
    const status = clericChannel();
    const turn = status.definition.actions!.find((action) => action.label === "Expulsar muertos vivientes")!;
    expect(planResourceAction(turn, status, mods({ wis: 4 }), 4)).toEqual({
      formula: null,
      die: null,
      save: { ability: "wis", dc: 16 },
    });
  });

  it("Tomar aliento suma el nivel de guerrero y Golpe aturdidor espera al nivel 5", () => {
    const [secondWind] = classResources({ classes: [cls("fighter", 3)], edition: "2014", resourcesUsed: {} }, mods());
    expect(planResourceAction(secondWind.definition.actions![0], secondWind, mods(), 2)?.formula).toBe("1d10+3");

    const [ki] = classResources({ classes: [cls("monk", 4)], edition: "2014", resourcesUsed: {} }, mods());
    const stun = ki.definition.actions!.find((action) => action.label === "Golpe aturdidor")!;
    expect(planResourceAction(stun, ki, mods({ wis: 3 }), 2)).toBeNull();
    expect(planResourceAction(stun, { ...ki, classLevel: 5 }, mods({ wis: 3 }), 3)?.save).toEqual({
      ability: "con",
      dc: 14,
    });
  });

  it("la Inspiración bárdica entrega el dado sin tirarlo", () => {
    const [inspiration] = classResources(
      { classes: [cls("bard", 5)], edition: "2014", resourcesUsed: {} },
      mods({ cha: 3 }),
    );
    expect(planResourceAction(inspiration.definition.actions![0], inspiration, mods({ cha: 3 }), 3)).toEqual({
      formula: null,
      die: "d8",
      save: null,
    });
  });
});
