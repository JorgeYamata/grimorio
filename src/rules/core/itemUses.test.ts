import { describe, expect, it } from "vitest";
import { ARMORS, createArmorItem, findArmor } from "../../content/srd/armors";
import { createMagicItem, findMagicItem } from "../../content/srd/magicItems";
import { computeArmorClass } from "./equipment";
import { chargeOptions, recharge, scaledDice, spendUse } from "./itemUses";
import { itemModifiers } from "./itemEffects";

describe("armaduras del catálogo", () => {
  it("cota de mallas +1 y escudo +2 calculan la CA", () => {
    const mail = { ...createArmorItem(findArmor("chain-mail")!, 1), equipped: true };
    const shield = { ...createArmorItem(findArmor("shield")!, 2), equipped: true };
    expect(mail.name).toBe("Cota de mallas +1");
    expect(mail.properties).toBe("Fuerza 13");
    expect(computeArmorClass([mail, shield], 3, 0).value).toBe(16 + 1 + 2 + 2);
    const studded = { ...createArmorItem(findArmor("studded-leather")!), equipped: true };
    expect(computeArmorClass([studded], 4, 0).value).toBe(16);
    const half = { ...createArmorItem(findArmor("half-plate")!), equipped: true };
    expect(computeArmorClass([half], 4, 0)).toMatchObject({ value: 17, stealthDisadvantage: true });
    expect(ARMORS).toHaveLength(13);
  });
});

describe("cargas y consumibles", () => {
  it("escala los dados con cargas extra", () => {
    expect(scaledDice("3d4+3", "1d4+1", 2)).toBe("5d4+5");
    expect(scaledDice("8d6", "1d6", 0)).toBe("8d6");
    expect(scaledDice("8d6", "1d6", 3)).toBe("11d6");
  });

  it("varita de bolas de fuego: gasta cargas, ofrece cargas extra y se recarga sin pasar del máximo", () => {
    const wand = createMagicItem(findMagicItem("wand-of-fireballs")!);
    const [use] = wand.uses;
    expect(wand.charges).toEqual({ current: 7, max: 7 });
    expect(chargeOptions(wand, use)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const spent = spendUse(wand, 3)!;
    expect(spent.charges?.current).toBe(4);
    expect(spendUse({ ...wand, charges: { current: 0, max: 7 } }, 1)).toBeNull();
    expect(chargeOptions({ charges: { current: 0, max: 7 } }, use)).toEqual([]);
    expect(recharge(spent, 6).charges?.current).toBe(7);
  });

  it("poción: gasta una unidad y cura", () => {
    const potion = { ...createMagicItem(findMagicItem("potion-of-greater-healing")!), quantity: 2 };
    expect(potion.category).toBe("consumable");
    expect(potion.uses[0]).toMatchObject({ kind: "healing", dice: "4d4+4" });
    expect(spendUse(potion, 0)?.quantity).toBe(1);
    expect(spendUse({ ...potion, quantity: 0 }, 0)).toBeNull();
  });

  it("Piedra de la suerte suma a pruebas y salvaciones", () => {
    const stone = { ...createMagicItem(findMagicItem("stone-of-good-luck")!), attuned: true };
    expect(itemModifiers({ inventory: [stone] }).bonus).toMatchObject({ check: 1, save: 1 });
  });
});
