import { describe, expect, it } from "vitest";
import { hpBonus, hpBonusParts, withHpBonus } from "./hitPointBonus";

const feat = (target: "hp" | "hpPerLevel" | "ac", value: number, addProficiency = false) => ({
  id: target,
  featId: null,
  name: target === "hp" ? "Bendición" : "Duro",
  category: "general" as const,
  source: "",
  description: "",
  effects: [{ target, value, addProficiency, condition: "always" as const }],
});
const classes = [{ level: 3 }, { level: 2 }] as never;

describe("PG extra", () => {
  it("suma PG fijos, PG por nivel de personaje y Dureza enana", () => {
    const character = {
      feats: [feat("hpPerLevel", 2), feat("hp", 5), feat("ac", 1)],
      classes,
      speciesId: "srd51:hill-dwarf",
    };
    expect(hpBonusParts(character)).toEqual([
      { source: "Duro", amount: 10 },
      { source: "Bendición", amount: 5 },
      { source: "Dureza enana", amount: 5 },
    ]);
    expect(hpBonus({ feats: [feat("hp", 0, true)], classes, speciesId: null }, 3)).toBe(3);
  });

  it("ajusta solo la diferencia con lo ya sumado", () => {
    const base = {
      feats: [feat("hpPerLevel", 2)],
      classes,
      speciesId: null,
      combat: { hpMax: 40, hpCurrent: 30 } as never,
      hpBonusApplied: 4,
    };
    const result = withHpBonus(base);
    expect(result.combat).toMatchObject({ hpMax: 46, hpCurrent: 36 });
    expect(result.hpBonusApplied).toBe(10);
    expect(withHpBonus(result)).toBe(result);
  });
});
