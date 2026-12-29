import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { packTemplateCsv, parsePackCsv } from "./packFormat";
import { parseCellList, sheetTemplateFeats, sheetTemplateItems, sheetTemplateSubclasses } from "./packSheets";
import { clearLocalData } from "../../cloud/syncEngine";
import { db } from "../../db/database";
import { importPack } from "../../db/packRepository";

beforeEach(async () => {
  await clearLocalData();
});

describe("hojas de cálculo de los paquetes", () => {
  it("lee la escritura corta de efectos y usos", () => {
    expect(
      parseCellList("ataque_poderoso ataque=-5 dano=10 armas=cuerpo_a_cuerpo; pg_por_nivel valor=2", "tipo"),
    ).toEqual([
      { tipo: "ataque_poderoso", ataque: "-5", dano: "10", armas: "cuerpo a cuerpo" },
      { tipo: "pg_por_nivel", valor: "2" },
    ]);
    expect(parseCellList('"Bola de fuego" dados=8d6 nota="una vez; por turno"', "nombre")).toEqual([
      { nombre: "Bola de fuego", dados: "8d6", nota: "una vez; por turno" },
    ]);
    expect(() => parseCellList("ventaja suelto", "tipo")).toThrow("campo=valor");
  });

  it("las cuatro plantillas se leen sin errores y se reconocen solas", () => {
    const spells = parsePackCsv(packTemplateCsv(), "Mis libros", "2024");
    expect(spells.kinds).toEqual(["spells"]);
    expect(spells.errors).toEqual([]);
    const subclasses = parsePackCsv(sheetTemplateSubclasses(), "Mis libros", "2024");
    expect(subclasses).toMatchObject({ kinds: ["subclasses"], errors: [] });
    expect(subclasses.subclasses[0].features.map((feature) => feature.level)).toEqual([3, 6]);
    const feats = parsePackCsv(sheetTemplateFeats(), "Mis libros", "2014");
    expect(feats).toMatchObject({ kinds: ["feats"], errors: [] });
    expect(feats.feats[0].sheetEffects.map((effect) => effect.kind)).toEqual(["powerAttack", "weaponExtra"]);
    expect(feats.feats[1].effects[0]).toMatchObject({ target: "hpPerLevel", value: 2 });
    const items = parsePackCsv(sheetTemplateItems(), "Mis libros", "2024");
    expect(items).toMatchObject({ kinds: ["items"], errors: [] });
    expect(items.items.map((item) => item.item.category)).toEqual(["weapon", "armor", "magic", "consumable"]);
    expect(items.items[0].item.weapon).toMatchObject({ damage: "1d8", attackBonus: 1, mastery: "topple" });
    expect(items.items[1].item.armor).toMatchObject({ type: "heavy", baseAc: 16 });
    expect(items.items[2].item.uses[0]).toMatchObject({ label: "Rayo de hielo", save: { ability: "con", dc: 15 } });
  });

  it("importar una hoja de dotes no borra los hechizos del mismo paquete", async () => {
    await importPack(parsePackCsv(packTemplateCsv(), "Mis libros", "2024"));
    const spellCount = await db.spells.count();
    expect(spellCount).toBeGreaterThan(0);
    await importPack(parsePackCsv(sheetTemplateFeats(), "Mis libros", "2024"));
    expect(await db.spells.count()).toBe(spellCount);
    expect(await db.feats.count()).toBe(2);
  });

  it("explica qué falta si la hoja no es de ninguna plantilla", () => {
    expect(() => parsePackCsv("hola,adios\n1,2", "X", "2024")).toThrow("títulos de las columnas");
  });
});
