import { describe, expect, it } from "vitest";
import { attackHits, rangeLabel, targetForRoll, targetPlan } from "./targeting";

describe("objetivo al azar", () => {
  it("con 4 jugadores usa 1d8 de dos en dos, como el DM de Jorge", () => {
    const plan = targetPlan(4)!;
    expect(plan.sides).toBe(8);
    expect([0, 1, 2, 3].map((i) => rangeLabel(plan, i))).toEqual(["1–2", "3–4", "5–6", "7–8"]);
    expect(targetForRoll(plan, 1)).toBe(0);
    expect(targetForRoll(plan, 6)).toBe(2);
    expect(targetForRoll(plan, 8)).toBe(3);
  });

  it("con 2 usa nones y pares", () => {
    const plan = targetPlan(2)!;
    expect(plan.parity).toBe(true);
    expect(targetForRoll(plan, 3)).toBe(0);
    expect(targetForRoll(plan, 4)).toBe(1);
    expect(rangeLabel(plan, 1)).toBe("Pares");
  });

  it("elige un dado que se reparta parejo", () => {
    expect(targetPlan(3)!.sides).toBe(6);
    expect(targetPlan(5)!.sides).toBe(10);
    expect(targetPlan(6)!.sides).toBe(12);
    expect(targetPlan(7)!.sides).toBe(7);
    expect(targetPlan(10)!.sides).toBe(20);
    expect(targetPlan(1)).toBeNull();
  });

  it("decide si un ataque impacta", () => {
    expect(attackHits(15, 11, 15)).toBe(true);
    expect(attackHits(14, 10, 15)).toBe(false);
    expect(attackHits(25, 1, 15)).toBe(false);
    expect(attackHits(8, 20, 15)).toBe(true);
  });
});
