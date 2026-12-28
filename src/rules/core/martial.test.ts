import { describe, expect, it } from "vitest";
import { defaultCombat, type Character } from "../../models/character";
import { rollAdvice } from "./advantage";
import { criticalKind } from "../dice";
import { criticalThreshold, damageAfterResistance, fastMovement, martialAttack, rageDamage } from "./martial";

type Source = Pick<Character, "classes" | "edition" | "combat" | "inventory">;
const make = (classes: [string, string, number][], edition: "2014" | "2024" = "2024", raging = false): Source => ({
  edition,
  classes: classes.map(([classId, subclass, level]) => ({
    name: classId,
    subclass,
    level,
    casterType: "none",
    spellAbility: null,
    classId,
    hitDie: 12,
  })),
  combat: { ...defaultCombat(), raging },
  inventory: [],
});

describe("combate marcial", () => {
  it("Movimiento rápido: +10 pies desde nivel 5, no con armadura pesada", () => {
    expect(fastMovement(make([["barbarian", "", 4]]))).toBe(0);
    expect(fastMovement(make([["barbarian", "", 5]]))).toBe(10);
    const heavy = {
      ...make([["barbarian", "", 5]]),
      inventory: [{ equipped: true, armor: { type: "heavy" } }] as never,
    };
    expect(fastMovement(heavy)).toBe(0);
  });

  it("daño de furia por nivel", () => {
    expect([1, 8, 9, 15, 16, 20].map(rageDamage)).toEqual([2, 2, 3, 3, 4, 4]);
  });

  it("la furia suma daño con Fuerza (2014: solo cuerpo a cuerpo)", () => {
    const melee = { strength: true, ranged: false };
    expect(martialAttack(make([["barbarian", "", 9]], "2024", true), melee).damageBonus).toBe(3);
    expect(martialAttack(make([["barbarian", "", 9]], "2024", false), melee).damageBonus).toBe(0);
    expect(
      martialAttack(make([["barbarian", "", 9]], "2024", true), { strength: false, ranged: false }).damageBonus,
    ).toBe(0);
    expect(
      martialAttack(make([["barbarian", "", 5]], "2014", true), { strength: true, ranged: true }).damageBonus,
    ).toBe(0);
    expect(
      martialAttack(make([["barbarian", "", 5]], "2024", true), { strength: true, ranged: true }).damageBonus,
    ).toBe(2);
  });

  it("Frenesí del Berserker 2024 y Golpe brutal", () => {
    const berserker = make(
      [
        ["barbarian", "Senda del Berserker", 15],
        ["fighter", "", 3],
      ],
      "2024",
      true,
    );
    expect(martialAttack(berserker, { strength: true, ranged: false }).extras).toEqual([
      expect.objectContaining({ label: "Frenesí", dice: "3d6" }),
      expect.objectContaining({ label: "Golpe brutal", dice: "1d10" }),
    ]);
    const calm = make([["barbarian", "Senda del Berserker", 15]], "2024", false);
    expect(martialAttack(calm, { strength: true, ranged: false }).extras).toEqual([]);
    const old = make([["barbarian", "Senda del Berserker", 15]], "2014", true);
    expect(martialAttack(old, { strength: true, ranged: false }).extras).toEqual([]);
  });

  it("Crítico mejorado del Campeón", () => {
    expect(criticalThreshold(make([["fighter", "Campeón", 3]]))).toBe(19);
    expect(criticalThreshold(make([["fighter", "Campeón", 15]]))).toBe(18);
    expect(criticalThreshold(make([["fighter", "Campeón", 2]]))).toBe(20);
    expect(criticalThreshold(make([["fighter", "Maestro de batalla", 10]]))).toBe(20);
    const roll = { terms: [], modifier: 0, total: 19, natural: 19 };
    expect(criticalKind(roll)).toBeNull();
    expect(criticalKind(roll, 19)).toBe("critical");
  });

  it("en furia: ventaja en Fuerza, resistencia y Ataque temerario", () => {
    const raging = make([["barbarian", "", 5]], "2024", true);
    expect(rollAdvice(raging, { kind: "save", ability: "str" }).advantage).toContain("Furia");
    expect(rollAdvice(raging, { kind: "attack", ability: "str", reckless: true }).advantage).toContain(
      "Ataque temerario",
    );
    expect(rollAdvice(raging, { kind: "attack", ability: "dex", reckless: true }).mode).toBe("normal");
    expect(damageAfterResistance(raging, 13, "slashing")).toEqual({ amount: 6, reason: "resistencia por Furia" });
    expect(damageAfterResistance(raging, 13, "fire").amount).toBe(13);
  });
});
