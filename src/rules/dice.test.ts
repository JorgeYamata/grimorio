import { describe, expect, it } from "vitest";
import {
  criticalKind,
  cryptoDie,
  d20Formula,
  describeBreakdown,
  parseFormula,
  rollFormula,
  supportsAdvantage,
} from "./dice";

// Dado "cargado" para pruebas: devuelve los valores en orden.
const loaded = (...values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length];
};

describe("parseFormula", () => {
  it("entiende fórmulas comunes", () => {
    expect(parseFormula("1d20+5")).toEqual({ terms: [{ count: 1, sides: 20, sign: 1 }], modifier: 5 });
    expect(parseFormula("d20")).toEqual({ terms: [{ count: 1, sides: 20, sign: 1 }], modifier: 0 });
    expect(parseFormula("2D6 + 1d4 - 1")).toEqual({
      terms: [
        { count: 2, sides: 6, sign: 1 },
        { count: 1, sides: 4, sign: 1 },
      ],
      modifier: -1,
    });
  });

  it("rechaza lo que no entiende o lo exagerado", () => {
    expect(() => parseFormula("")).toThrow(/fórmula/);
    expect(() => parseFormula("hola")).toThrow(/No entiendo/);
    expect(() => parseFormula("5")).toThrow(/al menos un dado/);
    expect(() => parseFormula("1d1")).toThrow(/caras/);
    expect(() => parseFormula("101d6")).toThrow(/Máximo 100/);
  });
});

describe("rollFormula", () => {
  it("suma los dados y el modificador", () => {
    const result = rollFormula("2d6+3", "normal", loaded(4, 5));
    expect(result.total).toBe(12);
    expect(describeBreakdown(result)).toBe("2d6 [4, 5] + 3");
  });

  it("con ventaja tira dos d20 y se queda con el mayor; con desventaja, con el menor", () => {
    const advantage = rollFormula("1d20+2", "advantage", loaded(7, 15));
    expect(advantage.total).toBe(17);
    expect(advantage.natural).toBe(15);
    expect(describeBreakdown(advantage)).toBe("d20 [7, 15] + 2");

    const disadvantage = rollFormula("1d20+2", "disadvantage", loaded(7, 15));
    expect(disadvantage.total).toBe(9);
  });

  it("ignora la ventaja si la tirada no es de un solo d20", () => {
    expect(supportsAdvantage(parseFormula("2d6"))).toBe(false);
    expect(rollFormula("2d6", "advantage", loaded(1, 2)).terms[0].rolls).toEqual([1, 2]);
  });

  it("reconoce críticos y pifias del d20", () => {
    expect(criticalKind(rollFormula("1d20+3", "normal", loaded(20)))).toBe("critical");
    expect(criticalKind(rollFormula("1d20", "normal", loaded(1)))).toBe("fumble");
    expect(criticalKind(rollFormula("2d20", "normal", loaded(20, 20)))).toBeNull();
  });

  it("resta grupos de dados con signo menos", () => {
    expect(rollFormula("1d8-1d4", "normal", loaded(6, 3)).total).toBe(3);
  });
});

describe("dado criptográfico", () => {
  it("siempre da un número entre 1 y las caras", () => {
    for (let i = 0; i < 500; i++) {
      const value = cryptoDie(20);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(20);
    }
  });

  it("arma la fórmula a partir de un bonificador", () => {
    expect(d20Formula(5)).toBe("1d20+5");
    expect(d20Formula(0)).toBe("1d20");
    expect(d20Formula(-1)).toBe("1d20-1");
  });
});
