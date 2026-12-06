import { describe, expect, it } from "vitest";
import { defaultSpellcasting } from "../../models/character";
import {
  arcaneRecoveryBudget,
  convertSlotToPoints,
  createSlotWithPoints,
  magicalCunningAmount,
  recoverPactSlots,
  recoverSlots,
  SORCERY_POINTS_KEY,
  validateArcaneRecovery,
} from "./slotRecovery";

const withUsed = (slotsUsed: number[], pactSlotsUsed = 0) => ({
  ...defaultSpellcasting(),
  slotsUsed: [...slotsUsed, ...Array(9 - slotsUsed.length).fill(0)],
  pactSlotsUsed,
});

describe("Recuperación arcana", () => {
  it("permite niveles hasta la mitad del nivel de mago, redondeando hacia arriba", () => {
    expect(arcaneRecoveryBudget(1)).toBe(1);
    expect(arcaneRecoveryBudget(5)).toBe(3);
    expect(validateArcaneRecovery([1, 2], 5, [1, 1])).toBeNull();
    expect(validateArcaneRecovery([2, 2], 5, [0, 2])).toMatch(/como máximo/);
  });

  it("no recupera nivel 6 o más ni espacios que no estén gastados", () => {
    expect(validateArcaneRecovery([6], 20, [0, 0, 0, 0, 0, 1])).toMatch(/nivel 6/);
    expect(validateArcaneRecovery([1, 1], 5, [1])).toMatch(/gastados/);
    expect(validateArcaneRecovery([], 5, [1])).toMatch(/al menos/);
  });

  it("devuelve los espacios elegidos", () => {
    expect(recoverSlots(withUsed([2, 1]), [1, 2]).slotsUsed.slice(0, 2)).toEqual([1, 0]);
  });
});

describe("Fuente de magia", () => {
  it("crear un espacio cuesta puntos y recupera un espacio gastado", () => {
    const result = createSlotWithPoints(withUsed([0, 1]), {}, { max: 5, used: 0 }, 2);
    expect(result.spellcasting.slotsUsed[1]).toBe(0);
    expect(result.resourcesUsed[SORCERY_POINTS_KEY]).toBe(3);
  });

  it("no crea sin puntos suficientes ni sin espacios gastados", () => {
    expect(() => createSlotWithPoints(withUsed([0, 0, 1]), {}, { max: 5, used: 1 }, 3)).toThrow(/cuesta 5/);
    expect(() => createSlotWithPoints(withUsed([0]), {}, { max: 5, used: 0 }, 1)).toThrow(/gastados/);
    expect(() => createSlotWithPoints(withUsed([0]), {}, { max: 20, used: 0 }, 6)).toThrow(/1 a 5/);
  });

  it("convertir un espacio da tantos puntos como su nivel, sin pasar del máximo", () => {
    const result = convertSlotToPoints(withUsed([0, 0]), { [SORCERY_POINTS_KEY]: 4 }, { max: 5, used: 4 }, 2, 3);
    expect(result.spellcasting.slotsUsed[1]).toBe(1);
    expect(result.resourcesUsed[SORCERY_POINTS_KEY]).toBe(2);
    const capped = convertSlotToPoints(withUsed([0, 0, 0]), {}, { max: 5, used: 1 }, 3, 2);
    expect(capped.resourcesUsed[SORCERY_POINTS_KEY]).toBe(0);
  });

  it("no convierte sin espacios o con los puntos llenos", () => {
    expect(() => convertSlotToPoints(withUsed([2]), {}, { max: 5, used: 3 }, 1, 2)).toThrow(/No te quedan/);
    expect(() => convertSlotToPoints(withUsed([0]), {}, { max: 5, used: 0 }, 1, 2)).toThrow(/todos tus puntos/);
  });
});

describe("brujo", () => {
  it("Astucia mágica recupera la mitad redondeando hacia arriba, todos en nivel 20", () => {
    expect(magicalCunningAmount(3, 11)).toBe(2);
    expect(magicalCunningAmount(4, 20)).toBe(4);
    expect(recoverPactSlots(withUsed([], 3), 2).pactSlotsUsed).toBe(1);
  });
});
