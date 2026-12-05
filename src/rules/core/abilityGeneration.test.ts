import { describe, expect, it } from "vitest";
import {
  applyAssignment,
  assignmentComplete,
  assignValue,
  canAdjustPointBuy,
  emptyAssignment,
  pointBuyCost,
  pointBuyStart,
  rollAbilitySet,
  scoreFromRolls,
  STANDARD_ARRAY,
  suggestAssignment,
} from "./abilityGeneration";

const loaded = (...values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length];
};

describe("4d6 quitando el menor", () => {
  it("suma los tres dados más altos", () => {
    expect(scoreFromRolls([3, 6, 1, 5])).toEqual({ rolls: [3, 6, 1, 5], dropped: 2, total: 14 });
  });

  it("si hay empate en el menor, solo quita uno", () => {
    expect(scoreFromRolls([2, 2, 6, 6]).total).toBe(14);
  });

  it("genera seis valores entre 3 y 18", () => {
    const set = rollAbilitySet(loaded(6, 6, 6, 1));
    expect(set).toHaveLength(6);
    expect(set.every((roll) => roll.total === 18)).toBe(true);
    for (const roll of rollAbilitySet()) {
      expect(roll.total).toBeGreaterThanOrEqual(3);
      expect(roll.total).toBeLessThanOrEqual(18);
    }
  });
});

describe("compra de puntos", () => {
  it("empieza en 8 sin gastar nada y el máximo típico cuesta 27", () => {
    expect(pointBuyCost(pointBuyStart())).toBe(0);
    expect(pointBuyCost({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 })).toBe(27);
  });

  it("no deja pasar de 15, bajar de 8 ni gastar más de 27", () => {
    const start = pointBuyStart();
    expect(canAdjustPointBuy(start, "str", -1)).toBe(false);
    expect(canAdjustPointBuy({ ...start, str: 15 }, "str", 1)).toBe(false);
    expect(canAdjustPointBuy({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 }, "int", 1)).toBe(false);
    expect(canAdjustPointBuy(start, "str", 1)).toBe(true);
  });
});

describe("asignar valores", () => {
  it("sugiere el valor más alto para la característica principal", () => {
    const assignment = suggestAssignment(STANDARD_ARRAY, ["wis", "con"]);
    expect(applyAssignment(STANDARD_ARRAY, assignment)).toMatchObject({ wis: 15, con: 14 });
  });

  it("al elegir un valor ya usado, intercambia con la otra característica", () => {
    let assignment = suggestAssignment(STANDARD_ARRAY, ["str"]); // str = 15 (posición 0)
    const dexIndex = assignment.dex;
    assignment = assignValue(assignment, "dex", 0); // dex toma el 15
    expect(assignment.dex).toBe(0);
    expect(assignment.str).toBe(dexIndex);
    expect(assignmentComplete(assignment)).toBe(true);
  });

  it("no se puede aplicar si falta alguna", () => {
    expect(assignmentComplete(emptyAssignment())).toBe(false);
    expect(() => applyAssignment(STANDARD_ARRAY, emptyAssignment())).toThrow(/Asigna/);
  });
});
