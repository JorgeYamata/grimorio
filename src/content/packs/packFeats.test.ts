import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { packContents, packTemplateJson, parsePackJson } from "./packFormat";
import { clearLocalData } from "../../cloud/syncEngine";
import { db } from "../../db/database";
import { importPack, installedPacks, removePack } from "../../db/packRepository";
import { listCustomFeats } from "../../db/spellRepository";
import { featsFor, findFeat } from "../characterOptions";
import { setCustomFeats } from "../customContent";
import { featFromDefinition } from "../../models/traits";

const pack = (dotes: unknown[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({ formato: "grimorio-paquete", version: 1, nombre: "Mis libros", edicion: "2014", dotes, ...extra });

beforeEach(async () => {
  await clearLocalData();
  setCustomFeats([]);
});

describe("dotes en los paquetes", () => {
  it("lee dotes con efectos escritos en español", () => {
    const parsed = parsePackJson(
      pack([
        {
          clave: "maestro",
          nombre: "Maestro de prueba",
          tipo: "general",
          requisito: "FUE 13",
          descripcion: "Texto de mi libro.",
          efectos: [
            { tipo: "ataque_poderoso", ataque: -5, dano: 10, armas: "pesadas" },
            { tipo: "dado_extra", nombre: "Mango", dados: "1d4", armas: "cuerpo a cuerpo" },
            { tipo: "pg_por_nivel", valor: 2 },
            { tipo: "iniciativa", competencia: "sí" },
            { tipo: "ventaja", en: "pruebas", habilidad: "sigilo" },
            { tipo: "resistencia", dano: "veneno" },
            { tipo: "salvaciones", valor: 1 },
          ],
        },
      ]),
    );
    expect(parsed.errors).toEqual([]);
    const [feat] = parsed.feats;
    expect(feat.id).toBe("pack:mis-libros:2014:maestro");
    expect(feat.effects).toEqual([
      { target: "hpPerLevel", value: 2, addProficiency: false, condition: "always" },
      { target: "initiative", value: 0, addProficiency: true, condition: "always" },
    ]);
    expect(feat.sheetEffects.map((effect) => effect.kind)).toEqual([
      "powerAttack",
      "weaponExtra",
      "advantage",
      "resistance",
      "bonus",
    ]);
    expect(feat.sheetEffects[2]).toMatchObject({ skill: "stealth", on: "check" });
  });

  it("explica los errores de una dote sin romper el resto del paquete", () => {
    const parsed = parsePackJson(
      pack([
        { nombre: "Buena", efectos: [] },
        { nombre: "Mala", efectos: [{ tipo: "volar" }] },
        { nombre: "Otra mala", efectos: [{ tipo: "dado_extra", nombre: "X", dados: "mucho" }] },
      ]),
    );
    expect(parsed.feats.map((feat) => feat.name)).toEqual(["Buena"]);
    expect(parsed.errors[0]).toBe("Dote 2 (Mala): efecto 1: no entiendo el tipo de efecto «volar»");
    expect(parsed.errors[1]).toContain("Dote 3 (Otra mala): efecto 1:");
  });

  it("se importan, salen en el catálogo y se copian con sus efectos al personaje", async () => {
    const parsed = parsePackJson(
      pack([{ nombre: "Robusto de prueba", efectos: [{ tipo: "dano_armas", competencia: "sí", armas: "pesadas" }] }]),
    );
    const result = await importPack(parsed);
    expect(result.featsAdded).toBe(1);
    const feats = await listCustomFeats();
    expect(installedPacks([], [], feats)[0]).toMatchObject({ featCount: 1, name: "Mis libros" });
    setCustomFeats(feats);
    const definition = featsFor("2014").find((item) => item.name === "Robusto de prueba")!;
    expect(featsFor("2024").some((item) => item.name === "Robusto de prueba")).toBe(false);
    expect(findFeat(definition.id)?.source).toBe("Mis libros");
    const instance = featFromDefinition(definition, "Nivel 4");
    expect(instance.sheetEffects).toEqual([{ kind: "weaponDamage", value: 0, addProficiency: true, weapons: "heavy" }]);
    expect(await removePack("mis-libros")).toMatchObject({ feats: 1 });
    expect(await db.feats.count()).toBe(0);
  });

  it("la plantilla trae una dote de ejemplo válida y el resumen cuenta dotes", () => {
    const parsed = parsePackJson(packTemplateJson());
    expect(parsed.errors).toEqual([]);
    expect(parsed.feats).toHaveLength(1);
    expect(packContents(0, 0, 3)).toBe("3 dotes");
    expect(packContents(12, 2, 1)).toBe("12 hechizos, 2 subclases y 1 dote");
  });
});
