import { describe, expect, it } from "vitest";
import { effectiveScores, effectTotals, multiclassRequirement, unarmoredDefenseBonus } from "./effects";

const alert = { effects: [{ target: "initiative" as const, value: 0, addProficiency: true, condition: "always" as const }] };
const defense = { effects: [{ target: "ac" as const, value: 1, addProficiency: false, condition: "armored" as const }] };
const fast = { effects: [{ target: "speed" as const, value: 10, addProficiency: false, condition: "always" as const }] };

const modifiers = { str: 0, dex: 2, con: 3, int: 0, wis: 1, cha: 0 };

describe("effectTotals", () => {
  it("Alerta suma el bonificador por competencia a la iniciativa", () => {
    expect(effectTotals([alert], 3, false).initiative).toBe(3);
  });

  it("Defensa solo suma con armadura puesta", () => {
    expect(effectTotals([defense], 3, true).ac).toBe(1);
    expect(effectTotals([defense], 3, false).ac).toBe(0);
  });

  it("suma varios efectos a la vez", () => {
    expect(effectTotals([alert, defense, fast], 2, true)).toEqual({ ac: 1, initiative: 2, speed: 10 });
  });
});

describe("effectiveScores", () => {
  it("suma los aumentos a la puntuación base", () => {
    const base = { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 15 };
    const result = effectiveScores(base, [
      { ability: "cha", value: 2 },
      { ability: "dex", value: 1 },
      { ability: "cha", value: 1 },
    ]);
    expect(result).toMatchObject({ cha: 18, dex: 15, str: 10 });
  });
});

describe("unarmoredDefenseBonus", () => {
  const barbarian = { ability: "con" as const, allowsShield: true };
  const monk = { ability: "wis" as const, allowsShield: false };

  it("el bárbaro suma CON sin armadura, aun con escudo", () => {
    expect(unarmoredDefenseBonus([barbarian], modifiers, false, true)).toBe(3);
  });

  it("no aplica si llevas armadura", () => {
    expect(unarmoredDefenseBonus([barbarian], modifiers, true, false)).toBe(0);
  });

  it("el monje suma SAB, pero no con escudo", () => {
    expect(unarmoredDefenseBonus([monk], modifiers, false, false)).toBe(1);
    expect(unarmoredDefenseBonus([monk], modifiers, false, true)).toBe(0);
  });
});

describe("multiclassRequirement", () => {
  const scores = { str: 12, dex: 14, con: 10, int: 10, wis: 12, cha: 13 };

  it("pide 13 en todas las características principales (paladín: FUE y CAR)", () => {
    expect(multiclassRequirement({ primaryAbilities: { mode: "all", abilities: ["str", "cha"] } }, scores)).toEqual({
      ok: false,
      missing: ["str"],
    });
  });

  it("el guerrero acepta FUE o DES", () => {
    expect(multiclassRequirement({ primaryAbilities: { mode: "any", abilities: ["str", "dex"] } }, scores).ok).toBe(true);
  });
});
