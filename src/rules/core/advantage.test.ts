import { describe, expect, it } from "vitest";
import { defaultCombat, type Character } from "../../models/character";
import { describeAdvice, rollAdvice } from "./advantage";
import type { ActiveEffect } from "./sheetEffects";

type Source = Pick<Character, "classes" | "edition" | "combat" | "inventory">;
const barbarian = (level: number, extra: Partial<Source> = {}): Source => ({
  edition: "2024",
  classes: [
    { name: "Bárbaro", subclass: "", level, casterType: "none", spellAbility: null, classId: "barbarian", hitDie: 12 },
  ],
  combat: defaultCombat(),
  inventory: [],
  ...extra,
});
const withConditions = (conditions: string[], exhaustion = 0, edition: "2014" | "2024" = "2024") =>
  barbarian(1, { edition, combat: { ...defaultCombat(), conditions, exhaustion } });

describe("ventaja y desventaja automáticas", () => {
  it("Sentido del peligro y Instinto salvaje del bárbaro", () => {
    expect(rollAdvice(barbarian(2), { kind: "save", ability: "dex" })).toMatchObject({
      mode: "advantage",
      advantage: ["Sentido del peligro"],
    });
    expect(rollAdvice(barbarian(1), { kind: "save", ability: "dex" }).mode).toBe("normal");
    expect(rollAdvice(barbarian(6), { kind: "initiative" }).mode).toBe("normal");
    expect(rollAdvice(barbarian(7), { kind: "initiative" }).advantage).toEqual(["Instinto salvaje"]);
    const incapacitated = barbarian(2, { combat: { ...defaultCombat(), conditions: ["incapacitated"] } });
    expect(rollAdvice(incapacitated, { kind: "save", ability: "dex" }).mode).toBe("normal");
  });

  it("condiciones", () => {
    expect(rollAdvice(withConditions(["poisoned"]), { kind: "attack" })).toMatchObject({
      mode: "disadvantage",
      disadvantage: ["Envenenado"],
    });
    expect(rollAdvice(withConditions(["poisoned"]), { kind: "check", ability: "wis" }).mode).toBe("disadvantage");
    expect(rollAdvice(withConditions(["restrained"]), { kind: "save", ability: "dex" }).mode).toBe("disadvantage");
    // Invisible y derribado a la vez: se anulan.
    const both = rollAdvice(withConditions(["invisible", "prone"]), { kind: "attack" });
    expect(both.mode).toBe("normal");
    expect(describeAdvice(both)).toBe("ventaja (Invisible) y desventaja (Derribado) se anulan");
    expect(rollAdvice(withConditions(["paralyzed"]), { kind: "save", ability: "str" }).autoFail).toMatch(/Paralizado/);
  });

  it("agotamiento: desventaja en 2014, penalizador en 2024", () => {
    expect(rollAdvice(withConditions([], 1, "2014"), { kind: "check", ability: "str" }).mode).toBe("disadvantage");
    expect(rollAdvice(withConditions([], 1, "2014"), { kind: "attack" }).mode).toBe("normal");
    expect(rollAdvice(withConditions([], 3, "2014"), { kind: "attack" }).mode).toBe("disadvantage");
    const tired = rollAdvice(withConditions([], 2, "2024"), { kind: "save", ability: "con" });
    expect(tired).toMatchObject({ mode: "normal", penalty: -4 });
  });

  it("armadura que estorba el Sigilo", () => {
    const armored = barbarian(1, {
      inventory: [
        {
          id: "a",
          name: "Cota de malla",
          category: "armor",
          quantity: 1,
          weight: 55,
          equipped: true,
          attuned: false,
          notes: "",
          armor: { type: "heavy", baseAc: 16, dexCap: 0, strength: 13, stealthDisadvantage: true },
          weapon: null,
          acBonus: 0,
        } as never,
      ],
    });
    expect(rollAdvice(armored, { kind: "check", ability: "dex", skill: "stealth" }).disadvantage).toEqual([
      "Cota de malla",
    ]);
    expect(rollAdvice(armored, { kind: "check", ability: "dex", skill: "acrobatics" }).mode).toBe("normal");
  });

  it("rasgos con efecto de ventaja", () => {
    const effect = (e: ActiveEffect["effect"]): ActiveEffect => ({
      source: "Ojos de tormenta",
      subclassId: "x",
      classIndex: 0,
      classLevel: 3,
      effect: e,
    });
    const perception = effect({
      kind: "advantage",
      mode: "advantage",
      on: "check",
      ability: null,
      skill: "perception",
    });
    const wisSaves = effect({ kind: "advantage", mode: "advantage", on: "save", ability: "wis", skill: null });
    const source = barbarian(1);
    expect(rollAdvice(source, { kind: "check", ability: "wis", skill: "perception" }, [perception]).mode).toBe(
      "advantage",
    );
    expect(rollAdvice(source, { kind: "check", ability: "wis", skill: "insight" }, [perception]).mode).toBe("normal");
    expect(rollAdvice(source, { kind: "save", ability: "wis" }, [wisSaves]).advantage).toEqual(["Ojos de tormenta"]);
    expect(rollAdvice(source, { kind: "save", ability: "int" }, [wisSaves]).mode).toBe("normal");
  });
});
