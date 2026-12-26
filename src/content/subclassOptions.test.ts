import { describe, expect, it } from "vitest";
import type { CustomSubclass } from "../models/subclass";
import { classFeatureGroups } from "../rules/core/classFeatures";
import { parsePackJson } from "./packs/packFormat";
import { findSubclass, subclassOptions } from "./subclassOptions";

const pack = parsePackJson(
  JSON.stringify({
    formato: "grimorio-paquete",
    nombre: "Mis libros",
    edicion: "2014",
    subclases: [
      {
        nombre: "Juramento de Ejemplo",
        clase: "Paladín",
        descripcion: "Una subclase inventada.",
        rasgos: [
          { nivel: 7, nombre: "Aura de ejemplo", descripcion: "Algo." },
          { nivel: 3, nombre: "Canalizar ejemplo", descripcion: "Otra cosa." },
        ],
      },
      { nombre: "Sin clase", clase: "Herrero" },
      { nombre: "Rasgo malo", clase: "Mago", rasgos: [{ nivel: 30, nombre: "X" }] },
    ],
  }),
);
const custom: CustomSubclass[] = pack.subclasses;

describe("subclases de paquetes", () => {
  it("lee las subclases del JSON, ordena sus rasgos y explica los errores", () => {
    expect(pack.spells).toEqual([]);
    expect(custom).toHaveLength(1);
    expect(custom[0]).toMatchObject({
      id: "pack:mis-libros:2014:juramento-de-ejemplo",
      classId: "paladin",
      edition: "2014",
      source: "Mis libros",
      intro: "Una subclase inventada.",
    });
    expect(custom[0].features.map((feature) => feature.level)).toEqual([3, 7]);
    expect(pack.errors).toEqual([
      "Subclase 2 (Sin clase): no entiendo la clase «Herrero»",
      "Subclase 3 (Rasgo malo): el rasgo 1 necesita un nivel de 1 a 20",
    ]);
  });

  it("el menú muestra primero la del SRD y luego las del paquete de esa clase y edición", () => {
    const options = subclassOptions("paladin", "2014", custom);
    expect(options.map((option) => option.source)).toEqual(["SRD", "Mis libros"]);
    expect(subclassOptions("paladin", "2024", custom)).toHaveLength(1);
    expect(subclassOptions("wizard", "2014", custom).map((option) => option.source)).toEqual(["SRD"]);
    expect(subclassOptions(null, "2014", custom)).toEqual([]);
  });

  it("reconoce la subclase escrita en la hoja", () => {
    expect(findSubclass("paladin", "2014", "juramento de ejemplo", custom)?.source).toBe("Mis libros");
    expect(findSubclass("paladin", "2014", "Juramento de Entrega", custom)?.source).toBe("SRD");
    expect(findSubclass("paladin", "2014", "Juramento de la Venganza", custom)).toBeNull();
  });

  it("los rasgos del paquete salen en la hoja en lugar del aviso genérico de su nivel", () => {
    const [group] = classFeatureGroups(
      [{ classId: "paladin", name: "Paladín", level: 7, subclass: "Juramento de Ejemplo" }],
      "2014",
      custom,
    );
    expect(group.subclassFeatures.map((feature) => feature.name)).toEqual(["Canalizar ejemplo", "Aura de ejemplo"]);
    expect(group.features.some((feature) => feature.subclass && [3, 7].includes(feature.level))).toBe(false);
  });
});
