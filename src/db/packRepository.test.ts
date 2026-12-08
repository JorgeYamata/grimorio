import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { parsePackCsv } from "../content/packs/packFormat";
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
      { slug: "mis-libros", name: "Mis libros", spellCount: 2, editions: ["2024"] },
    ]);

    const result = await importPack(parsePackCsv([header, row("Uno"), row("Tres")].join("\n"), "Mis libros", "2024"));
    expect(result).toEqual({ added: 2, removed: 1 });
    expect((await db.spells.toArray()).map((spell) => spell.name).sort()).toEqual(["Tres", "Uno"]);
    expect(await db.tombstones.count()).toBe(1); // "Dos" se borra también de la nube

    expect(await removePack("mis-libros")).toBe(2);
    expect(await db.spells.count()).toBe(0);
  });

  it("no toca los hechizos personalizados ni otros paquetes", async () => {
    await db.spells.put({ ...parsePackCsv([header, row("Mío")].join("\n"), "X", "2024").spells[0], id: "custom:1" });
    await importPack(parsePackCsv([header, row("A")].join("\n"), "Otro", "2024"));
    await importPack(parsePackCsv([header, row("B")].join("\n"), "Mis libros", "2024"));
    await removePack("mis-libros");
    expect((await db.spells.toArray()).map((spell) => spell.id).sort()).toEqual(["custom:1", "pack:otro:2024:a"]);
  });
});
