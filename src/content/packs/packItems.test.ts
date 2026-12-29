import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { packContents, packTemplateJson, parsePackJson } from "./packFormat";
import { itemFromPack } from "./packItems";
import { clearLocalData } from "../../cloud/syncEngine";
import { db } from "../../db/database";
import { importPack, installedPacks, removePack } from "../../db/packRepository";
import { listCustomItems } from "../../db/spellRepository";
import { computeArmorClass } from "../../rules/core/equipment";
import { weaponAttack } from "../../rules/core/attacks";
import { itemModifiers } from "../../rules/core/itemEffects";

const pack = (objetos: unknown[]) =>
  JSON.stringify({ formato: "grimorio-paquete", version: 1, nombre: "Mis libros", edicion: "2024", objetos });
const mods = { str: 4, dex: 2, con: 1, int: 0, wis: 0, cha: 0 };

beforeEach(async () => {
  await clearLocalData();
});

describe("objetos en los paquetes", () => {
  it("la plantilla trae ejemplos válidos de arma, armadura, objeto con cargas y consumible", () => {
    const parsed = parsePackJson(packTemplateJson());
    expect(parsed.errors).toEqual([]);
    expect(parsed.items.map((item) => item.item.category)).toEqual(["weapon", "armor", "magic", "consumable"]);
  });

  it("un arma +1 con dados extra calcula su ataque y daño", () => {
    const [axe] = parsePackJson(packTemplateJson()).items;
    const item = itemFromPack(axe);
    expect(item.weapon).toMatchObject({ martial: true, mastery: "topple", attackBonus: 1, extraDice: "1d6" });
    const attack = weaponAttack(item.weapon!, mods, 3);
    expect(attack.attackBonus).toBe(4 + 3 + 1);
    expect(attack.damage).toBe("1d8+1d6+5");
  });

  it("una armadura +1 con resistencia da su CA y su efecto al sintonizarla", () => {
    const [, mail] = parsePackJson(packTemplateJson()).items;
    const item = { ...itemFromPack(mail), equipped: true, attuned: true };
    expect(computeArmorClass([item], 2, 0)).toMatchObject({ value: 17, stealthDisadvantage: true });
    expect(itemModifiers({ inventory: [item] }).resistances).toEqual([
      { damageType: "fire", source: "Cota de ejemplo" },
    ]);
  });

  it("objeto con cargas, recarga y uso con salvación; escudo con CA por defecto", () => {
    const parsed = parsePackJson(
      pack([
        {
          nombre: "Báculo",
          tipo: "mágico",
          cargas: 10,
          recarga: "1d6+4",
          usos: [{ nombre: "Ola", dados: "6d6", por_carga: "1d6", tipo_dano: "trueno", salvacion: "CON", cd: 16 }],
        },
        { nombre: "Escudo +2", tipo: "escudo", bono: 2 },
        { nombre: "Malo", tipo: "arma" },
        { nombre: "Raro", tipo: "magico", efectos: [{ tipo: "pg_por_nivel", valor: 1 }] },
      ]),
    );
    const [staff, shield] = parsed.items;
    expect(staff.item.charges).toEqual({ current: 10, max: 10 });
    expect(staff.item.uses[0]).toMatchObject({ dice: "6d6", perCharge: "1d6", save: { ability: "con", dc: 16 } });
    expect(shield.item.acBonus).toBe(4);
    expect(parsed.errors).toEqual([
      'Objeto 3 (Malo): un arma necesita "arma": { "dados": ... }',
      "Objeto 4 (Raro): efecto 1: «pg_por_nivel» no sirve en un objeto",
    ]);
  });

  it("se importan, se listan y se quitan con el paquete", async () => {
    const result = await importPack(parsePackJson(packTemplateJson()));
    expect(result.itemsAdded).toBe(4);
    const items = await listCustomItems();
    expect(installedPacks([], [], [], items)[0]).toMatchObject({ itemCount: 4 });
    expect(packContents(0, 0, 0, 4)).toBe("4 objetos");
    expect(await removePack("mis-libros")).toMatchObject({ items: 4 });
    expect(await db.items.count()).toBe(0);
  });
});
