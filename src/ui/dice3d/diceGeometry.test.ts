import { describe, expect, it } from "vitest";
import { buildDie, diceForResult, MAX_DICE_3D, SUPPORTED_SIDES } from "./diceGeometry";

describe("formas de los dados", () => {
  it.each(SUPPORTED_SIDES)("el d%i tiene una cara por número, hacia afuera y sin repetir", (sides) => {
    const die = buildDie(sides);
    expect(die.faces).toHaveLength(sides);
    expect(new Set(die.faces.map((face) => face.label)).size).toBe(sides);
    for (const face of die.faces) {
      expect(face.normal.length()).toBeCloseTo(1, 5);
      expect(face.center.dot(face.normal)).toBeGreaterThan(0); // la normal sale del dado
      expect(Math.abs(face.up.dot(face.normal))).toBeLessThan(1e-6); // el "arriba" del número va sobre la cara
      expect(face.size).toBeGreaterThan(0);
    }
  });

  it("en el d6 las caras opuestas suman 7", () => {
    const die = buildDie(6);
    for (const face of die.faces) {
      const opposite = die.faces.find((other) => other.normal.dot(face.normal) < -0.99)!;
      expect(Number(face.label) + Number(opposite.label)).toBe(7);
    }
  });

  it("el d10 de decenas va de 00 a 90", () => {
    expect(buildDie(10, true).faces.map((face) => face.label).sort()).toEqual(
      ["00", "10", "20", "30", "40", "50", "60", "70", "80", "90"].sort(),
    );
  });

  it("no inventa dados de caras raras", () => {
    expect(() => buildDie(7)).toThrow();
  });
});

describe("dados de una tirada", () => {
  it("muestra todos los dados y atenúa el descartado por ventaja", () => {
    expect(diceForResult([{ sides: 20, rolls: [7, 15], kept: [15] }])).toEqual([
      { sides: 20, label: "7", tens: false, dimmed: true },
      { sides: 20, label: "15", tens: false, dimmed: false },
    ]);
  });

  it("un d100 se muestra con dos d10", () => {
    expect(diceForResult([{ sides: 100, rolls: [47], kept: [47] }]).map((die) => die.label)).toEqual(["40", "7"]);
    expect(diceForResult([{ sides: 100, rolls: [100], kept: [100] }]).map((die) => die.label)).toEqual(["00", "10"]);
  });

  it("se salta caras raras y no pasa del máximo", () => {
    expect(diceForResult([{ sides: 3, rolls: [2], kept: [2] }])).toEqual([]);
    const many = diceForResult([{ sides: 6, rolls: Array(30).fill(3), kept: Array(30).fill(3) }]);
    expect(many).toHaveLength(MAX_DICE_3D);
  });
});
