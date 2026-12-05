import { describe, expect, it } from "vitest";
import type { Spell } from "../models/spell";
import { emptySpellFilters, filterSpells } from "./spellFilters";

function spell(overrides: Partial<Spell>): Spell {
  return {
    id: "test:spell",
    edition: "2024",
    source: "Prueba",
    name: "Hechizo",
    level: 1,
    school: "evocation",
    castingTime: "1 acción",
    range: "60 pies",
    components: { verbal: true, somatic: false, material: false, materialDescription: "" },
    duration: "Instantánea",
    concentration: false,
    ritual: false,
    classes: ["wizard"],
    description: "",
    higherLevels: "",
    effect: null,
    ...overrides,
  };
}

const spells: Spell[] = [
  spell({ id: "a", name: "Palabra de curación", school: "abjuration", classes: ["cleric"] }),
  spell({ id: "b", name: "Bola de fuego", level: 3, edition: "2014" }),
  spell({ id: "c", name: "Luz", level: 0, classes: ["cleric", "wizard"] }),
  spell({ id: "d", name: "Detectar magia", school: "divination", concentration: true, ritual: true }),
];

const ids = (result: Spell[]) => result.map((entry) => entry.id);

describe("filterSpells", () => {
  it("busca por nombre ignorando acentos y mayúsculas", () => {
    expect(ids(filterSpells(spells, { ...emptySpellFilters, text: "CURACION" }))).toEqual(["a"]);
  });

  it("filtra por edición", () => {
    expect(ids(filterSpells(spells, { ...emptySpellFilters, edition: "2014" }))).toEqual(["b"]);
  });

  it("filtra los trucos con nivel 0", () => {
    expect(ids(filterSpells(spells, { ...emptySpellFilters, level: 0 }))).toEqual(["c"]);
  });

  it("combina clase y escuela", () => {
    const result = filterSpells(spells, { ...emptySpellFilters, spellClass: "cleric", school: "abjuration" });
    expect(ids(result)).toEqual(["a"]);
  });

  it("muestra solo concentración o solo rituales", () => {
    expect(ids(filterSpells(spells, { ...emptySpellFilters, concentration: true }))).toEqual(["d"]);
    expect(ids(filterSpells(spells, { ...emptySpellFilters, ritual: true }))).toEqual(["d"]);
  });

  it("ordena por nivel y luego por nombre", () => {
    expect(ids(filterSpells(spells, emptySpellFilters))).toEqual(["c", "d", "a", "b"]);
  });
});