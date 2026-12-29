import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { parsePackJson } from "../content/packs/packFormat";
import { clearLocalData } from "../cloud/syncEngine";
import { mergeById } from "../models/sharedPack";
import { db } from "./database";
import { importPack } from "./packRepository";
import { listCustomSpells, listCustomSubclasses } from "./spellRepository";

const pack = (name: string, spells: string[]) =>
  parsePackJson(
    JSON.stringify({
      formato: "grimorio-paquete",
      nombre: name,
      edicion: "2024",
      hechizos: spells.map((nombre) => ({
        nombre,
        nivel: 1,
        escuela: "Evocación",
        tiempo: "1 acción",
        alcance: "Toque",
        componentes: "V",
        duracion: "Instantáneo",
        clases: "Mago",
      })),
      subclases: [{ nombre: `Subclase de ${name}`, clase: "Mago", rasgos: [{ nivel: 3, nombre: "Rasgo" }] }],
    }),
  );

beforeEach(async () => {
  await clearLocalData();
});

describe("paquetes compartidos en la mesa", () => {
  it("lo propio va primero y no se repite", () => {
    expect(
      mergeById(
        [{ id: "a", n: 1 }],
        [
          { id: "a", n: 2 },
          { id: "b", n: 3 },
        ],
      ),
    ).toEqual([
      { id: "a", n: 1 },
      { id: "b", n: 3 },
    ]);
  });

  it("el buscador y el menú de subclases incluyen lo que compartió el DM", async () => {
    await importPack(pack("Mis libros", ["Mío"]));
    const fromDm = pack("Libros del DM", ["Del DM"]);
    await db.sharedPacks.put({
      key: "mesa-1:libros-del-dm",
      tableId: "mesa-1",
      slug: "libros-del-dm",
      name: "Libros del DM",
      spells: fromDm.spells,
      subclasses: fromDm.subclasses,
      feats: fromDm.feats,
      items: fromDm.items,
      updatedAt: new Date().toISOString(),
    });
    expect((await listCustomSpells()).map((spell) => spell.name).sort()).toEqual(["Del DM", "Mío"]);
    expect((await listCustomSubclasses()).map((item) => item.source).sort()).toEqual(["Libros del DM", "Mis libros"]);

    await clearLocalData(); // al cambiar de cuenta también se borran
    expect(await listCustomSpells()).toEqual([]);
  });
});
