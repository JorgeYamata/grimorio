import { describe, it, expect } from "vitest";
import { proficiencyBonus } from "./proficiency";

describe("proficiencyBonus", () => {
  it.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [8, 3],
    [9, 4],
    [12, 4],
    [13, 5],
    [16, 5],
    [17, 6],
    [20, 6],
  ])("nivel %i → +%i", (level, expected) => {
    expect(proficiencyBonus(level)).toBe(expected);
  });

  it("sigue la misma fórmula después del nivel 20 (reglas de la casa)", () => {
    expect(proficiencyBonus(21)).toBe(7);
  });

  it.each([0, -1, 2.5, NaN])("rechaza el nivel inválido %s", (level) => {
    expect(() => proficiencyBonus(level)).toThrow();
  });
});