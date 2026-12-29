import { describe, expect, it } from "vitest";
import type { Weapon } from "../../models/character";
import { parseFormula } from "../dice";
import { attackableWeapons, criticalFormula, defaultWeaponProficiency, unarmedStrike, weaponAbility, weaponAttack, withBonus } from "./attacks";

const mods = (str: number, dex: number) => ({ str, dex, con: 0, int: 0, wis: 0, cha: 0 });
const longsword: Weapon = {
  kind: "melee",
  martial: true,
  damage: "1d8",
  damageType: "slashing",
  versatile: "1d10",
  finesse: false,
  thrown: false,
  range: "",
  attackBonus: 0,
  damageBonus: 0,
  proficient: true,
  mastery: "sap",
  masteryChosen: false,
  extraDice: null,
  extraDamageType: null,
};

describe("ataques con armas", () => {
  it("un arma mágica con 2d6 de fuego los suma a la tirada de daño", () => {
    const flame = { ...longsword, extraDice: "2d6", extraDamageType: "fire" as const };
    const attack = weaponAttack(flame, mods(3, 1), 2);
    expect(attack.damage).toBe("1d8+2d6+3");
    expect(attack.versatileDamage).toBe("1d10+2d6+3");
    expect(criticalFormula(attack.damage)).toBe("2d8+4d6+3");
  });

  it("espada larga con FUE +3 y competencia +2: ataque +5, daño 1d8+3 o 1d10+3 a dos manos", () => {
    expect(weaponAttack(longsword, mods(3, 1), 2)).toEqual({
      ability: "str",
      attackBonus: 5,
      damage: "1d8+3",
      versatileDamage: "1d10+3",
      valid: true,
    });
  });

  it("sin competencia no suma el bonificador; un arma +1 suma al ataque y al daño si se indica", () => {
    const magic = { ...longsword, proficient: false, attackBonus: 1, damageBonus: 1 };
    const attack = weaponAttack(magic, mods(3, 1), 2);
    expect(attack.attackBonus).toBe(4);
    expect(attack.damage).toBe("1d8+4");
  });

  it("las armas sutiles usan la mejor entre FUE y DES; las de distancia, DES", () => {
    expect(weaponAbility({ kind: "melee", finesse: true }, mods(1, 4))).toBe("dex");
    expect(weaponAbility({ kind: "melee", finesse: true }, mods(4, 1))).toBe("str");
    expect(weaponAbility({ kind: "ranged", finesse: false }, mods(4, 1))).toBe("dex");
  });

  it("con modificador negativo resta al daño", () => {
    expect(withBonus("1d4", -1)).toBe("1d4-1");
  });

  it("el crítico duplica los dados, no el modificador", () => {
    expect(criticalFormula("1d8+3")).toBe("2d8+3");
    expect(criticalFormula("2d6+1d4-1")).toBe("4d6+2d4-1");
  });

  it("con la regla de máximo + dado, un juego de dados va al máximo y otro se tira", () => {
    expect(criticalFormula("1d8+3", "maxPlusRoll")).toBe("8+1d8+3");
    expect(criticalFormula("1d6", "maxPlusRoll")).toBe("6+1d6");
    expect(criticalFormula("2d6+1d4-1", "maxPlusRoll")).toBe("16+2d6+1d4-1");
  });

  it("la fórmula de máximo + dado se puede tirar y nunca baja del máximo", () => {
    const parsed = parseFormula(criticalFormula("1d8+3", "maxPlusRoll"));
    expect(parsed.modifier).toBe(11);
    expect(parsed.terms).toEqual([{ count: 1, sides: 8, sign: 1 }]);
  });

  it("marca si los dados de daño no se entienden", () => {
    expect(weaponAttack({ ...longsword, damage: "mucho" }, mods(0, 0), 2).valid).toBe(false);
  });

  it("golpe desarmado: 1 + FUE de daño, mínimo 1", () => {
    expect(unarmedStrike(mods(3, 0), 2)).toEqual({ attackBonus: 5, damage: 4 });
    expect(unarmedStrike(mods(-1, 0), 2).damage).toBe(1);
  });

  it("competencia por defecto: sencillas todos; marciales solo bárbaro, guerrero, paladín y explorador", () => {
    expect(defaultWeaponProficiency(false, [{ classId: "wizard" }])).toBe(true);
    expect(defaultWeaponProficiency(true, [{ classId: "wizard" }])).toBe(false);
    expect(defaultWeaponProficiency(true, [{ classId: "wizard" }, { classId: "fighter" }])).toBe(true);
  });

  it("lista primero las armas equipadas y omite las que no tienen datos o cantidad 0", () => {
    const base = { description: "", weight: 0, value: 0, properties: "", attuned: false, requiresAttunement: false, effects: [], charges: null, uses: [], rechargeDice: null, armor: null, acBonus: 0 };
    const list = attackableWeapons([
      { ...base, id: "a", name: "Daga", category: "weapon", quantity: 1, equipped: false, weapon: longsword },
      { ...base, id: "b", name: "Espada", category: "weapon", quantity: 1, equipped: true, weapon: longsword },
      { ...base, id: "c", name: "Cuerda", category: "gear", quantity: 1, equipped: false, weapon: null },
      { ...base, id: "d", name: "Rota", category: "weapon", quantity: 0, equipped: false, weapon: longsword },
    ]);
    expect(list.map((item) => item.name)).toEqual(["Espada", "Daga"]);
  });
});
