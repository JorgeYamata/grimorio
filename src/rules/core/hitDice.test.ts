import { describe, expect, it } from "vitest";
import { defaultCombat } from "../../models/character";
import { averageHitDieRoll, hitDiceTotals, recoverHitDice, spendHitDie } from "./hitDice";

const combat = { ...defaultCombat(), hpMax: 30, hpCurrent: 10 };

describe("dados de golpe", () => {
  it("cuenta un dado por nivel según la clase, también en multiclase", () => {
    const totals = hitDiceTotals([
      { hitDie: 10, level: 3 },
      { hitDie: 6, level: 2 },
    ]);
    expect(totals).toEqual({ d6: 2, d8: 0, d10: 3, d12: 0 });
  });

  it("el promedio redondea hacia arriba: d8 → 5, d12 → 7", () => {
    expect(averageHitDieRoll(8)).toBe(5);
    expect(averageHitDieRoll(12)).toBe(7);
  });

  it("gastar un dado cura la tirada + CON y lo marca como usado", () => {
    const totals = { d6: 0, d8: 2, d10: 0, d12: 0 };
    const result = spendHitDie(combat, "d8", 6, 2, totals);
    expect(result.hpCurrent).toBe(18);
    expect(result.hitDiceUsed.d8).toBe(1);
  });

  it("no permite gastar un dado que ya no queda", () => {
    const totals = { d6: 0, d8: 1, d10: 0, d12: 0 };
    const tired = { ...combat, hitDiceUsed: { d6: 0, d8: 1, d10: 0, d12: 0 } };
    expect(() => spendHitDie(tired, "d8", 4, 0, totals)).toThrow();
  });
});

describe("recoverHitDice", () => {
  const totals = { d6: 2, d8: 0, d10: 3, d12: 0 }; // 5 dados en total
  const used = { d6: 2, d8: 0, d10: 3, d12: 0 };

  it("2014: recupera la mitad del total (redondeando hacia abajo), primero los más grandes", () => {
    expect(recoverHitDice(used, totals, "2014")).toEqual({ d6: 2, d8: 0, d10: 1, d12: 0 }); // recupera 2 d10
  });

  it("2014: recupera al menos 1 dado", () => {
    expect(recoverHitDice({ d6: 0, d8: 1, d10: 0, d12: 0 }, { d6: 0, d8: 1, d10: 0, d12: 0 }, "2014").d8).toBe(0);
  });

  it("2024: recupera todos", () => {
    expect(recoverHitDice(used, totals, "2024")).toEqual({ d6: 0, d8: 0, d10: 0, d12: 0 });
  });
});
