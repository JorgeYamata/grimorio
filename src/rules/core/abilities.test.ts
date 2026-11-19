import { describe, it, expect } from "vitest";
import { abilityModifier } from "./abilities";

describe("abilityModifier", () => {
  it.each([
    [1, -5],
    [8, -1],
    [9, -1],
    [10, 0],
    [11, 0],
    [12, 1],
    [15, 2],
    [20, 5],
    [30, 10],
  ])("puntuación %i → modificador %i", (score, expected) => {
    expect(abilityModifier(score)).toBe(expected);
  });
});