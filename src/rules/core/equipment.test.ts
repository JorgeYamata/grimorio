import { describe, expect, it } from "vitest";
import type { ArmorType, InventoryItem } from "../../models/character";
import { computeArmorClass, currencyInGold, encumbrance, totalWeight } from "./equipment";

function item(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: "item",
    name: "Objeto",
    category: "gear",
    description: "",
    quantity: 1,
    weight: 0,
    value: 0,
    properties: "",
    equipped: false,
    attuned: false,
    requiresAttunement: false,
    effects: [],
    charges: null,
    uses: [],
    rechargeDice: null,
    armor: null,
    acBonus: 0,
    weapon: null,
    ...overrides,
  };
}

function armor(type: ArmorType, baseAc: number, overrides: Partial<InventoryItem> = {}): InventoryItem {
  return item({
    category: "armor",
    equipped: true,
    armor: { type, baseAc, stealthDisadvantage: type === "heavy" },
    ...overrides,
  });
}

const noCoins = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };

describe("computeArmorClass", () => {
  it("sin armadura es 10 + DES", () => {
    expect(computeArmorClass([], 2, 0).value).toBe(12);
  });

  it("armadura ligera suma toda la DES", () => {
    expect(computeArmorClass([armor("light", 11)], 3, 0).value).toBe(14);
  });

  it("armadura intermedia suma como máximo +2 de DES", () => {
    expect(computeArmorClass([armor("medium", 14)], 3, 0).value).toBe(16);
  });

  it("armadura pesada no usa la DES", () => {
    const result = computeArmorClass([armor("heavy", 18)], -1, 0);
    expect(result.value).toBe(18);
    expect(result.stealthDisadvantage).toBe(true);
  });

  it("suma el escudo, los bonificadores mágicos y el extra", () => {
    const shield = item({ category: "shield", equipped: true, acBonus: 2 });
    // 16 base + 1 armadura mágica + 2 escudo + 1 extra
    expect(computeArmorClass([armor("heavy", 16, { acBonus: 1 }), shield], 0, 1).value).toBe(20);
  });

  it("ignora la armadura que no está equipada", () => {
    expect(computeArmorClass([armor("heavy", 18, { equipped: false })], 2, 0).value).toBe(12);
  });

  it("avisa si hay dos armaduras equipadas", () => {
    expect(computeArmorClass([armor("light", 11), armor("heavy", 18)], 2, 0).warnings).toHaveLength(1);
  });
});

describe("totalWeight", () => {
  it("suma objetos por cantidad y las monedas (50 monedas = 1 lb)", () => {
    const inventory = [item({ quantity: 2, weight: 3 }), item({ weight: 20 })];
    expect(totalWeight(inventory, { ...noCoins, gp: 100 })).toBe(28);
  });
});

describe("encumbrance", () => {
  it("sin regla de carga no hay límite", () => {
    expect(encumbrance("off", 10, 500)).toEqual({ status: "ok", capacity: null });
  });

  it("capacidad de carga: FUE × 15", () => {
    expect(encumbrance("capacity", 10, 150)).toEqual({ status: "ok", capacity: 150 });
    expect(encumbrance("capacity", 10, 160).status).toBe("overCapacity");
  });

  it("regla variante: estorbado > FUE × 5, muy estorbado > FUE × 10", () => {
    expect(encumbrance("variant", 10, 40).status).toBe("ok");
    expect(encumbrance("variant", 10, 60).status).toBe("encumbered");
    expect(encumbrance("variant", 10, 110).status).toBe("heavilyEncumbered");
  });
});

describe("currencyInGold", () => {
  it("convierte todas las monedas a piezas de oro", () => {
    // 50 pc = 0.5 · 5 pp = 0.5 · 2 pe = 1 · 10 po · 1 ppt = 10
    expect(currencyInGold({ cp: 50, sp: 5, ep: 2, gp: 10, pp: 1 })).toBe(22);
  });
});