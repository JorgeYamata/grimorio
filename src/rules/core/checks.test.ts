import { describe, expect, it } from "vitest";
import type { ProficiencyLevel } from "../../models/character";
import { proficiencyContribution } from "./checks";

const cases: [ProficiencyLevel, number, number][] = [
  ["none", 3, 0],
  ["half", 3, 1],
  ["proficient", 3, 3],
  ["expertise", 3, 6],
  ["half", 2, 1],
  ["half", 5, 2],
  ["expertise", 6, 12],
];

describe("proficiencyContribution", () => {
  it.each(cases)("%s con bonificador +%i → +%i", (level, bonus, expected) => {
    expect(proficiencyContribution(level, bonus)).toBe(expected);
  });
});