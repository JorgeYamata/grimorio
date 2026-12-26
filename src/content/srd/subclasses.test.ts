import { describe, expect, it } from "vitest";
import { classFeatureGroups } from "../../rules/core/classFeatures";
import { findSubclass } from "../subclassOptions";
import { SRD_SUBCLASSES } from "./subclasses";

describe("subclases del SRD", () => {
  it("trae las 12 subclases de cada edición con sus rasgos", () => {
    for (const edition of ["2014", "2024"] as const) {
      const list = SRD_SUBCLASSES.filter((subclass) => subclass.edition === edition);
      expect(list).toHaveLength(12);
      for (const subclass of list) {
        expect(subclass.features.length, subclass.name).toBeGreaterThanOrEqual(4);
        for (const feature of subclass.features) {
          expect(feature.description.length, `${subclass.name} · ${feature.name}`).toBeGreaterThan(40);
        }
      }
    }
  });

  it("usa el texto oficial del SRD 5.1 en español para 2014", () => {
    const berserker = findSubclass("barbarian", "2014", "Senda del Berserker");
    expect(berserker?.features.map((feature) => feature.name)).toEqual([
      "Frenesí",
      "Furia Irracional",
      "Presencia Intimidante",
      "Represalia",
    ]);
    expect(berserker?.features[0].description).toContain("abandonarte al frenesí");
  });

  it("reconoce la subclase aunque se escriba distinto", () => {
    expect(findSubclass("paladin", "2014", "Juramento de Devoción")?.name).toBe("Juramento de Entrega");
    expect(findSubclass("cleric", "2024", "dominio de la vida")?.edition).toBe("2024");
    expect(findSubclass("sorcerer", "2014", "Linaje dracónico (rojo)")?.name).toBe("Linaje Dracónico");
    expect(findSubclass("cleric", "2014", "Dominio de la Guerra")).toBeNull();
    expect(findSubclass("cleric", "2014", "")).toBeNull();
  });

  it("los rasgos reales sustituyen a los avisos genéricos de subclase", () => {
    const life = { classId: "cleric", name: "Clérigo", level: 6, subclass: "Dominio de la Vida" };
    const [group] = classFeatureGroups([life], "2024");
    expect(group.features.some((feature) => feature.subclass)).toBe(false);
    expect(group.subclassFeatures.map((feature) => feature.name)).toContain("Sanador bendito");

    const war = { ...life, subclass: "Dominio de la Guerra" };
    const [other] = classFeatureGroups([war], "2024");
    expect(other.features.some((feature) => feature.subclass)).toBe(true);
    expect(other.subclassFeatures).toHaveLength(0);
  });
});
