import { describe, expect, it } from "vitest";
import { applyAward, awardColumns, describeAward, formatCoins } from "./awards";
import { defaultCurrency } from "./character";

const base = { xp: 100, inventory: [], currency: defaultCurrency() };

describe("recompensas del DM", () => {
  it("la XP se suma y nunca baja de 0", () => {
    expect(applyAward(base, { kind: "xp", xp: 300, payload: null })).toEqual({ xp: 400 });
    expect(applyAward(base, { kind: "xp", xp: -500, payload: null })).toEqual({ xp: 0 });
  });

  it("las monedas se suman a las que ya tiene", () => {
    const result = applyAward({ ...base, currency: { ...defaultCurrency(), gp: 5 } }, { kind: "coins", xp: null, payload: { gp: 10, sp: 3 } });
    expect(result.currency).toMatchObject({ gp: 15, sp: 3, cp: 0 });
  });

  it("un objeto se agrega al inventario con sus datos", () => {
    const result = applyAward(base, {
      kind: "item",
      xp: null,
      payload: { name: "Poción de curación", quantity: 2, weight: 0.5, value: 50, description: "Cura 2d4+2", category: "consumable" },
    });
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory![0]).toMatchObject({ name: "Poción de curación", quantity: 2, weight: 0.5, category: "consumable", equipped: false });
  });

  it("describe cada recompensa en pocas palabras", () => {
    expect(describeAward({ kind: "xp", xp: 1500, payload: null })).toBe("+1,500 XP");
    expect(describeAward({ kind: "coins", xp: null, payload: { gp: 15, pp: 1 } })).toBe("15 po, 1 ppt");
    expect(describeAward({ kind: "item", xp: null, payload: { name: "Cuerda", quantity: 3 } })).toBe("Cuerda ×3");
    expect(formatCoins({})).toBe("0 monedas");
  });

  it("convierte el formulario en columnas de la tabla", () => {
    expect(awardColumns({ kind: "xp", xp: 300, note: "  Goblins " })).toEqual({ kind: "xp", xp: 300, payload: null, note: "Goblins" });
    expect(awardColumns({ kind: "coins", coins: { gp: 2 }, note: "" }).payload).toEqual({ cp: 0, sp: 0, ep: 0, gp: 2, pp: 0 });
  });
});
