import { describe, expect, it } from "vitest";
import {
  adjustQuantity,
  createInventoryItem,
  removeItem,
  spendCharge,
  toggleEquipped,
  updateItem,
} from "./inventory";

describe("createInventoryItem", () => {
  it("crea armaduras con CA base y escudos con +2", () => {
    expect(createInventoryItem("Cuero", "armor").armor).toEqual({
      type: "light",
      baseAc: 11,
      stealthDisadvantage: false,
    });
    expect(createInventoryItem("Escudo", "shield").acBonus).toBe(2);
    expect(createInventoryItem("Cuerda", "gear").armor).toBeNull();
  });
});

describe("cantidades y usos", () => {
  it("la cantidad nunca baja de 0", () => {
    const rope = createInventoryItem("Cuerda", "gear");
    expect(adjustQuantity([rope], rope.id, -5)[0].quantity).toBe(0);
  });

  it("gastar un uso resta 1 sin bajar de 0", () => {
    const wand = { ...createInventoryItem("Varita", "magic"), charges: { current: 1, max: 7 } };
    const once = spendCharge([wand], wand.id);
    expect(once[0].charges?.current).toBe(0);
    expect(spendCharge(once, wand.id)[0].charges?.current).toBe(0);
  });
});

describe("toggleEquipped", () => {
  it("equipar una armadura quita la anterior, pero no el escudo", () => {
    const leather = { ...createInventoryItem("Cuero", "armor"), equipped: true };
    const plate = createInventoryItem("Placas", "armor");
    const shield = { ...createInventoryItem("Escudo", "shield"), equipped: true };

    const result = toggleEquipped([leather, plate, shield], plate.id);
    expect(result.map((item) => item.equipped)).toEqual([false, true, true]);
  });

  it("desequipar no afecta a los demás objetos", () => {
    const sword = { ...createInventoryItem("Espada", "weapon"), equipped: true };
    const dagger = { ...createInventoryItem("Daga", "weapon"), equipped: true };

    const result = toggleEquipped([sword, dagger], sword.id);
    expect(result.map((item) => item.equipped)).toEqual([false, true]);
  });
});

describe("updateItem y removeItem", () => {
  it("cambia solo el objeto indicado y elimina por id", () => {
    const first = createInventoryItem("A", "gear");
    const second = createInventoryItem("B", "gear");

    const updated = updateItem([first, second], second.id, { weight: 2.5 });
    expect(updated[0].weight).toBe(0);
    expect(updated[1].weight).toBe(2.5);
    expect(removeItem(updated, first.id)).toEqual([updated[1]]);
  });
});