import { describe, expect, it } from "vitest";
import { levelForXp, xpProgress } from "./experience";

describe("levelForXp", () => {
  it.each([
    [0, 1],
    [299, 1],
    [300, 2],
    [6500, 5],
    [355000, 20],
    [999999, 20],
  ])("%i XP → nivel %i", (xp, level) => {
    expect(levelForXp(xp)).toBe(level);
  });
});

describe("xpProgress", () => {
  it("calcula cuánto falta para el siguiente nivel", () => {
    expect(xpProgress(600)).toEqual({
      levelFromXp: 2,
      currentThreshold: 300,
      nextThreshold: 900,
      xpToNext: 300,
      progress: 0.5,
    });
  });

  it("en nivel 20 la barra queda llena", () => {
    expect(xpProgress(400000)).toMatchObject({ levelFromXp: 20, nextThreshold: null, progress: 1 });
  });
});
