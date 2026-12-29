import { describe, expect, it } from "vitest";
import { DIE_SPACING, layoutDice } from "./diceLayout";

// Pantalla vertical de teléfono vista por la cámara (más alta que ancha) y una de computadora.
const PHONE = { width: 5.3, height: 11.3 };
const DESKTOP = { width: 20, height: 11.3 };

const fits = (layout: ReturnType<typeof layoutDice>, screen: { width: number; height: number }) =>
  layout.positions.every(
    (point) =>
      Math.abs(point.x) + (DIE_SPACING * layout.scale) / 2 <= screen.width / 2 &&
      Math.abs(point.y) + (DIE_SPACING * layout.scale) / 2 <= screen.height / 2,
  );

describe("acomodo de los dados 3D", () => {
  it("pocos dados en computadora: tamaño normal en una fila", () => {
    const layout = layoutDice(3, DESKTOP.width, DESKTOP.height);
    expect(layout.scale).toBe(1);
    expect(layout.rows).toBe(1);
  });

  it("1d20+1d10+1d4+5d6 (8 dados) en el teléfono: caben todos, más pequeños", () => {
    const layout = layoutDice(8, PHONE.width, PHONE.height);
    expect(layout.scale).toBeLessThan(1);
    expect(layout.positions).toHaveLength(8);
    expect(fits(layout, PHONE)).toBe(true);
  });

  it("muchos dados (20) siguen cabiendo en el teléfono", () => {
    const layout = layoutDice(20, PHONE.width, PHONE.height);
    expect(fits(layout, PHONE)).toBe(true);
    expect(layout.columns * layout.rows).toBeGreaterThanOrEqual(20);
  });

  it("la última fila incompleta queda centrada", () => {
    const layout = layoutDice(5, PHONE.width, PHONE.height);
    const lastRow = layout.positions.slice(layout.columns * (layout.rows - 1));
    const middle = lastRow.reduce((sum, point) => sum + point.x, 0) / lastRow.length;
    expect(Math.abs(middle)).toBeLessThan(1e-9);
  });
});
