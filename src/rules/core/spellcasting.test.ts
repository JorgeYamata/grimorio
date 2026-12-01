import { describe, expect, it } from "vitest";
import type { CharacterClass } from "../../models/character";
import { pactSlots, spellAttackBonus, spellSaveDc, spellSlots } from "./spellcasting";

function casterClass(casterType: CharacterClass["casterType"], level: number): CharacterClass {
  return { name: "Clase", subclass: "", level, casterType, spellAbility: null, classId: null, hitDie: 8 };
}

// Arma la lista de 9 niveles: slots(4, 3, 2) = [4, 3, 2, 0, 0, 0, 0, 0, 0]
function slots(...values: number[]): number[] {
  return Array.from({ length: 9 }, (_, index) => values[index] ?? 0);
}

describe("spellSlots: una sola clase", () => {
  it("el lanzador completo sigue la tabla general", () => {
    expect(spellSlots([casterClass("full", 1)], "2024")).toEqual(slots(2));
    expect(spellSlots([casterClass("full", 5)], "2024")).toEqual(slots(4, 3, 2));
    expect(spellSlots([casterClass("full", 20)], "2014")).toEqual(slots(4, 3, 3, 3, 3, 2, 2, 1, 1));
  });

  it("sin clases lanzadoras no hay espacios", () => {
    expect(spellSlots([casterClass("none", 10)], "2024")).toEqual(slots());
  });

  it("paladín y explorador: en 2014 empiezan en nivel 2, en 2024 en nivel 1", () => {
    expect(spellSlots([casterClass("half", 1)], "2014")).toEqual(slots());
    expect(spellSlots([casterClass("half", 1)], "2024")).toEqual(slots(2));
    expect(spellSlots([casterClass("half", 5)], "2014")).toEqual(slots(4, 2));
    expect(spellSlots([casterClass("half", 5)], "2024")).toEqual(slots(4, 2));
  });

  it("el lanzador de un tercio empieza en nivel 3", () => {
    expect(spellSlots([casterClass("third", 2)], "2014")).toEqual(slots());
    expect(spellSlots([casterClass("third", 7)], "2014")).toEqual(slots(4, 2));
  });
});

describe("spellSlots: multiclase", () => {
  it("el medio lanzador redondea hacia abajo en 2014 y hacia arriba en 2024", () => {
    const classes = [casterClass("full", 3), casterClass("half", 3)];
    expect(spellSlots(classes, "2014")).toEqual(slots(4, 3)); // nivel de lanzador 3 + 1 = 4
    expect(spellSlots(classes, "2024")).toEqual(slots(4, 3, 2)); // nivel de lanzador 3 + 2 = 5
  });

  it("los niveles de brujo no cuentan para los espacios normales", () => {
    expect(spellSlots([casterClass("full", 5), casterClass("pact", 3)], "2024")).toEqual(slots(4, 3, 2));
  });
});

describe("pactSlots", () => {
  it("sigue la tabla de magia de pacto", () => {
    expect(pactSlots([casterClass("pact", 1)])).toEqual({ count: 1, level: 1 });
    expect(pactSlots([casterClass("pact", 5)])).toEqual({ count: 2, level: 3 });
    expect(pactSlots([casterClass("pact", 11)])).toEqual({ count: 3, level: 5 });
    expect(pactSlots([casterClass("pact", 17)])).toEqual({ count: 4, level: 5 });
  });

  it("sin niveles de brujo no hay espacios de pacto", () => {
    expect(pactSlots([casterClass("full", 5)])).toEqual({ count: 0, level: 0 });
  });
});

describe("CD y ataque de conjuros", () => {
  it("CD = 8 + modificador + competencia; ataque = modificador + competencia", () => {
    expect(spellSaveDc(3, 4)).toBe(15);
    expect(spellAttackBonus(3, 4)).toBe(7);
  });
});