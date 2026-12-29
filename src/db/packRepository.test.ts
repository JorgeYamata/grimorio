import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { parsePackCsv, parsePackJson } from "../content/packs/packFormat";
import { clearLocalData } from "../cloud/syncEngine";
import { db } from "./database";
import { importPack, installedPacks, removePack } from "./packRepository";

const header = "nombre,nivel,escuela,tiempo,alcance,componentes,duracion,clases";
const row = (name: string) => `${name},1,Evocación,1 acción,Toque,V,1 minuto,Mago`;

beforeEach(async () => {
  await clearLocalData();
});

describe("paquetes instalados", () => {
  it("importa, actualiza (quitando lo que ya no viene) y quita un paquete", async () => {
    await importPack(parsePackCsv([header, row("Uno"), row("Dos")].join("\n"), "Mis libros", "2024"));
    expect(installedPacks(await db.spells.toArray())).toEqual([
      {
        slug: "mis-libros",
        name: "Mis libros",
        spellCount: 2,
        subclassCount: 0,
        featCount: 0,
        itemCount: 0,
        editions: ["2024"],
      },
    ]);

    const result = await importPack(parsePackCsv([header, row("Uno"), row("Tres")].join("\n"), "Mis libros", "2024"));
    expect(result).toEqual({
      added: 2,
      removed: 1,
      subclassesAdded: 0,
      subclassesRemoved: 0,
      featsAdded: 0,
      featsRemoved: 0,
      itemsAdded: 0,
      itemsRemoved: 0,
    });
    expect((await db.spells.toArray()).map((spell) => spell.name).sort()).toEqual(["Tres", "Uno"]);
    expect(await db.tombstones.count()).toBe(1); // "Dos" se borra también de la nube

    expect(await removePack("mis-libros")).toEqual({ spells: 2, subclasses: 0, feats: 0, items: 0 });
    expect(await db.spells.count()).toBe(0);
  });

  it("no toca los hechizos personalizados ni otros paquetes", async () => {
    await db.spells.put({ ...parsePackCsv([header, row("Mío")].join("\n"), "X", "2024").spells[0], id: "custom:1" });
    await importPack(parsePackCsv([header, row("A")].join("\n"), "Otro", "2024"));
    await importPack(parsePackCsv([header, row("B")].join("\n"), "Mis libros", "2024"));
    await removePack("mis-libros");
    expect((await db.spells.toArray()).map((spell) => spell.id).sort()).toEqual(["custom:1", "pack:otro:2024:a"]);
  });

  it("guarda las subclases del paquete y las reemplaza al actualizarlo", async () => {
    const pack = (names: string[]) =>
      parsePackJson(
        JSON.stringify({
          formato: "grimorio-paquete",
          nombre: "Mis libros",
          edicion: "2014",
          subclases: names.map((nombre) => ({ nombre, clase: "Paladín", rasgos: [{ nivel: 3, nombre: "Rasgo" }] })),
        }),
      );
    await importPack(pack(["Juramento A", "Juramento B"]));
    expect(installedPacks([], await db.subclasses.toArray())).toEqual([
      {
        slug: "mis-libros",
        name: "Mis libros",
        spellCount: 0,
        subclassCount: 2,
        featCount: 0,
        itemCount: 0,
        editions: ["2014"],
      },
    ]);
    const result = await importPack(pack(["Juramento A"]));
    expect(result.subclassesRemoved).toBe(1);
    expect(await db.tombstones.where("table").equals("subclasses").count()).toBe(1);
    expect(await removePack("mis-libros")).toEqual({ spells: 0, subclasses: 1, feats: 0, items: 0 });
    expect(await db.subclasses.count()).toBe(0);
  });
});
