import { describe, expect, it } from "vitest";
import { CURRENT_SCHEMA_VERSION, defaultCharacterData, type Character } from "../../models/character";
import { setCustomSubclasses } from "../../content/customContent";
import { computeStats } from "../characterStats";
import {
  attacksPerAction,
  auraOfProtection,
  martialArtsDie,
  monkUnarmedStrike,
  offHandDamageMod,
  smiteDice,
  sneakAttackDice,
  styleBonus,
  unarmoredMovement,
} from "./classCombat";
import { martialAttack } from "./martial";

setCustomSubclasses([]);

const cls = (classId: string, level: number) => ({
  name: classId,
  subclass: "",
  level,
  casterType: "none" as const,
  spellAbility: null,
  classId,
  hitDie: 10 as const,
});
const style = (key: string) => ({
  id: key,
  featId: `srd521:fighting-style-${key}`,
  name: key,
  category: "fightingStyle" as const,
  source: "",
  description: "",
  effects: [],
  sheetEffects: [],
});

function make(classes: [string, number][], overrides: Partial<Character> = {}): Character {
  return {
    ...defaultCharacterData(),
    id: "t",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    edition: "2024",
    name: "Prueba",
    classes: classes.map(([id, level]) => cls(id, level)),
    species: "",
    background: "",
    alignment: "",
    abilityScores: { str: 16, dex: 16, con: 14, int: 10, wis: 14, cha: 16 },
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
    ...overrides,
  };
}

describe("rasgos de combate de las clases", () => {
  it("Ataque extra", () => {
    expect(attacksPerAction(make([["fighter", 4]]))).toBe(1);
    expect(attacksPerAction(make([["fighter", 5]]))).toBe(2);
    expect(attacksPerAction(make([["fighter", 11]]))).toBe(3);
    expect(attacksPerAction(make([["fighter", 20]]))).toBe(4);
    expect(attacksPerAction(make([["paladin", 5]]))).toBe(2);
    expect(attacksPerAction(make([["barbarian", 15], ["fighter", 3]]))).toBe(2);
  });

  it("estilos: Tiro con arco +2 a distancia, Duelo +2 a una mano, dos armas suma el modificador", () => {
    const archer = make([["fighter", 1]], { feats: [style("archery")] });
    expect(styleBonus(archer, { ranged: true, twoHanded: true, light: false }).attack).toBe(2);
    expect(styleBonus(archer, { ranged: false, twoHanded: false, light: false }).attack).toBe(0);
    const duelist = make([["fighter", 1]], { feats: [style("dueling")] });
    expect(styleBonus(duelist, { ranged: false, twoHanded: false, light: false }).damage).toBe(2);
    expect(styleBonus(duelist, { ranged: false, twoHanded: true, light: false }).damage).toBe(0);
    expect(offHandDamageMod(make([["fighter", 1]]), 3)).toBe(0);
    expect(offHandDamageMod(make([["fighter", 1]]), -1)).toBe(-1);
    expect(offHandDamageMod(make([["fighter", 1]], { feats: [style("two-weapon")] }), 3)).toBe(3);
  });

  it("Ataque furtivo solo con armas sutiles o a distancia", () => {
    const rogue = make([["rogue", 5]]);
    expect(sneakAttackDice(rogue)).toBe("3d6");
    const finesse = martialAttack(rogue, { strength: false, ranged: false, finesse: true });
    expect(finesse.extras.map((extra) => `${extra.label} ${extra.dice}`)).toEqual(["Ataque furtivo 3d6"]);
    expect(martialAttack(rogue, { strength: true, ranged: false, finesse: false }).extras).toEqual([]);
  });

  it("monje: dado de Artes marciales por edición, golpe desarmado y movimiento", () => {
    expect(martialArtsDie(make([["monk", 1]]))).toBe(6);
    expect(martialArtsDie({ ...make([["monk", 5]]), edition: "2014" })).toBe(6);
    expect(martialArtsDie(make([["monk", 17]]))).toBe(12);
    expect(monkUnarmedStrike(8, { str: 1, dex: 4, con: 0, int: 0, wis: 3, cha: 0 }, 3)).toEqual({
      ability: "dex",
      attackBonus: 7,
      damage: "1d8+4",
    });
    expect(unarmoredMovement(make([["monk", 6]]), false, false)).toBe(15);
    expect(unarmoredMovement(make([["monk", 6]]), true, false)).toBe(0);
    expect(computeStats(make([["monk", 2]])).speed).toBe(40);
  });

  it("paladín: Aura de protección a las salvaciones", () => {
    expect(auraOfProtection(make([["paladin", 5]]), 3)).toBe(0);
    expect(auraOfProtection(make([["paladin", 6]]), -1)).toBe(1);
    const before = computeStats(make([["paladin", 5]])).saves[0].bonus;
    const after = computeStats(make([["paladin", 6]])).saves[0].bonus;
    expect(after - before).toBe(3); // CAR 16
  });

  it("Castigo divino: 2d8 +1d8 por nivel (2014 máximo 5d8), +1d8 infernales, doble en crítico", () => {
    const plain = { fiendOrUndead: false, critical: false };
    expect(smiteDice("2024", 1, plain)).toBe("2d8");
    expect(smiteDice("2014", 5, plain)).toBe("5d8");
    expect(smiteDice("2024", 5, plain)).toBe("6d8");
    expect(smiteDice("2014", 4, { fiendOrUndead: true, critical: true })).toBe("12d8");
  });

  it("Golpes radiantes del paladín 11 en ataques cuerpo a cuerpo", () => {
    const paladin = make([["paladin", 11]]);
    expect(martialAttack(paladin, { strength: true, ranged: false }).extras[0]).toMatchObject({
      label: "Golpes radiantes",
      dice: "1d8",
    });
    expect(martialAttack(paladin, { strength: false, ranged: true }).extras).toEqual([]);
  });
});
