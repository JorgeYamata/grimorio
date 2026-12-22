import { describe, expect, it } from "vitest";
import {
  actionRolls,
  CHALLENGE_RATINGS,
  emptyMonsterFilters,
  filterMonsters,
  monsterInitiative,
  monsterSaveBonus,
  SRD_MONSTERS,
} from "./monsters";

const find = (name: string) => SRD_MONSTERS.find((monster) => monster.name === name)!;

describe("bestiario del SRD", () => {
  it("trae los 317 monstruos del SRD 5.1 con id único", () => {
    const of2014 = SRD_MONSTERS.filter((monster) => monster.edition === "2014");
    expect(of2014).toHaveLength(317);
    expect(new Set(SRD_MONSTERS.map((monster) => monster.id)).size).toBe(SRD_MONSTERS.length);
  });

  it("todos tienen sus datos básicos", () => {
    for (const monster of SRD_MONSTERS) {
      expect(monster.abilities, monster.name).toHaveLength(6);
      expect(monster.ac, monster.name).toBeGreaterThan(0);
      expect(monster.hp, monster.name).toBeGreaterThan(0);
      expect(monster.senses, monster.name).toBeTruthy();
    }
  });

  it("lee el texto oficial del goblin", () => {
    const goblin = find("Goblin");
    expect(goblin).toMatchObject({ size: "Pequeño", type: "Humanoide", ac: 15, hp: 7, hpFormula: "2d6", cr: "1/4" });
    expect(goblin.actions?.[0].text).toContain("+4 a impactar");
    expect(monsterInitiative(goblin)).toBe(2);
  });

  it("saca las tiradas de una acción", () => {
    const rolls = actionRolls(
      "Ataque con arma cuerpo a cuerpo: +9 a impactar, alcance 3 m, un objetivo. Impacto: 15 (3d6 + 5) de daño contundente más 7 (2d6) de daño de fuego.",
    );
    expect(rolls).toEqual([
      { kind: "attack", formula: "1d20+9", label: "+9" },
      { kind: "damage", formula: "3d6+5", label: "3d6+5 contundente" },
      { kind: "damage", formula: "2d6", label: "2d6 fuego" },
    ]);
  });

  it("filtra por nombre sin acentos, tipo y desafío", () => {
    const dragons = filterMonsters(SRD_MONSTERS, { ...emptyMonsterFilters, type: "Dragón", crMin: "20" });
    expect(dragons.every((monster) => monster.type === "Dragón" && monster.crValue >= 20)).toBe(true);
    expect(filterMonsters(SRD_MONSTERS, { ...emptyMonsterFilters, text: "golem" }).length).toBeGreaterThan(3);
    expect(CHALLENGE_RATINGS[0]).toBe("0");
  });

  it("da el bonificador de salvación de un monstruo", () => {
    const goblin = find("Goblin");
    expect(monsterSaveBonus(goblin, "dex")).toBe(2); // sin salvaciones escritas: su modificador
    const withSaves = SRD_MONSTERS.find((monster) => monster.saves?.includes("Des +6"))!;
    expect(monsterSaveBonus(withSaves, "dex")).toBe(6);
  });
});

describe("filtros nuevos del bestiario", () => {
  it("filtra por tamaño y por movimiento", () => {
    const flyingHuge = filterMonsters(SRD_MONSTERS, { ...emptyMonsterFilters, size: "Enorme", movement: "volar" });
    expect(flyingHuge.length).toBeGreaterThan(3);
    expect(flyingHuge.every((monster) => monster.size === "Enorme" && /volar/.test(monster.speed))).toBe(true);
  });
});
