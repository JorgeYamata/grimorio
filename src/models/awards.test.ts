import { describe, expect, it } from "vitest";
import { applyAward, awardColumns, describeAward, formatCoins } from "./awards";
import { defaultCurrency, defaultHouseRules, type CharacterClass } from "./character";

const base = {
  xp: 100,
  inventory: [],
  currency: defaultCurrency(),
  inspiration: 0,
  houseRules: defaultHouseRules(),
  levelUpsAvailable: 0,
  classes: [{ level: 3 }] as CharacterClass[],
};

describe("recompensas del DM", () => {
  it("la XP se suma y nunca baja de 0", () => {
    expect(applyAward(base, { kind: "xp", xp: 300, payload: null })).toEqual({ xp: 400 });
    expect(applyAward(base, { kind: "xp", xp: -500, payload: null })).toEqual({ xp: 0 });
  });

  it("las monedas se suman a las que ya tiene", () => {
    const result = applyAward(
      { ...base, currency: { ...defaultCurrency(), gp: 5 } },
      { kind: "coins", xp: null, payload: { gp: 10, sp: 3 } },
    );
    expect(result.currency).toMatchObject({ gp: 15, sp: 3, cp: 0 });
  });

  it("un objeto se agrega al inventario con sus datos", () => {
    const result = applyAward(base, {
      kind: "item",
      xp: null,
      payload: {
        name: "Poción de curación",
        quantity: 2,
        weight: 0.5,
        value: 50,
        description: "Cura 2d4+2",
        category: "consumable",
      },
    });
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory![0]).toMatchObject({
      name: "Poción de curación",
      quantity: 2,
      weight: 0.5,
      category: "consumable",
      equipped: false,
    });
  });

  it("describe cada recompensa en pocas palabras", () => {
    expect(describeAward({ kind: "xp", xp: 1500, payload: null })).toBe("+1,500 XP");
    expect(describeAward({ kind: "coins", xp: null, payload: { gp: 15, pp: 1 } })).toBe("15 po, 1 ppt");
    expect(describeAward({ kind: "item", xp: null, payload: { name: "Cuerda", quantity: 3 } })).toBe("Cuerda ×3");
    expect(formatCoins({})).toBe("0 monedas");
  });

  it("convierte el formulario en columnas de la tabla", () => {
    expect(awardColumns({ kind: "xp", xp: 300, note: "  Goblins " })).toEqual({
      kind: "xp",
      xp: 300,
      payload: null,
      note: "Goblins",
    });
    expect(awardColumns({ kind: "coins", coins: { gp: 2 }, note: "" }).payload).toEqual({
      cp: 0,
      sp: 0,
      ep: 0,
      gp: 2,
      pp: 0,
    });
  });

  it("la inspiración se suma sin pasar del máximo", () => {
    expect(applyAward(base, { kind: "inspiration", xp: null, payload: { amount: 1 } })).toEqual({ inspiration: 1 });
    expect(applyAward({ ...base, inspiration: 1 }, { kind: "inspiration", xp: null, payload: { amount: 1 } })).toEqual({
      inspiration: 1,
    });
    const roomy = { ...base, houseRules: { ...defaultHouseRules(), maxInspiration: 3 } };
    expect(applyAward(roomy, { kind: "inspiration", xp: null, payload: { amount: 2 } })).toEqual({ inspiration: 2 });
  });

  it("un hito da subidas de nivel, sin pasar del nivel 20", () => {
    expect(applyAward(base, { kind: "level", xp: null, payload: { levels: 1 } })).toEqual({ levelUpsAvailable: 1 });
    const almost = { ...base, classes: [{ level: 19 }] as CharacterClass[], levelUpsAvailable: 0 };
    expect(applyAward(almost, { kind: "level", xp: null, payload: { levels: 3 } })).toEqual({ levelUpsAvailable: 1 });
    expect(
      applyAward({ ...almost, levelUpsAvailable: 1 }, { kind: "level", xp: null, payload: { levels: 1 } }),
    ).toEqual({
      levelUpsAvailable: 1,
    });
  });

  it("describe y guarda los tipos nuevos", () => {
    expect(describeAward({ kind: "inspiration", xp: null, payload: { amount: 1 } })).toBe("Inspiración");
    expect(describeAward({ kind: "level", xp: null, payload: { levels: 2 } })).toBe("Subir 2 niveles (hito)");
    expect(awardColumns({ kind: "level", levels: 1, note: "Fin del capítulo" })).toEqual({
      kind: "level",
      xp: null,
      payload: { levels: 1 },
      note: "Fin del capítulo",
    });
  });
});
