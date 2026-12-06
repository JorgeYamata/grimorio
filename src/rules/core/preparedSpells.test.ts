import { describe, expect, it } from "vitest";
import type { Ability } from "../../models/character";
import { checkAddSpell, checkStatusChange, classSpellLimit, spellCounts } from "./preparedSpells";

const mods = (overrides: Partial<Record<Ability, number>> = {}): Record<Ability, number> => ({
  str: 0,
  dex: 0,
  con: 0,
  int: 0,
  wis: 0,
  cha: 0,
  ...overrides,
});

describe("límite por clase", () => {
  it("2024 usa la tabla de preparados de cada clase", () => {
    expect(classSpellLimit({ classId: "cleric", level: 11 }, "2024", mods())).toEqual({ kind: "prepared", count: 16 });
    expect(classSpellLimit({ classId: "wizard", level: 20 }, "2024", mods())).toEqual({ kind: "prepared", count: 25 });
    expect(classSpellLimit({ classId: "paladin", level: 1 }, "2024", mods())).toEqual({ kind: "prepared", count: 2 });
    expect(classSpellLimit({ classId: "fighter", level: 5 }, "2024", mods())).toBeNull();
  });

  it("2014: clérigo, druida y mago preparan modificador + nivel; paladín + mitad del nivel", () => {
    expect(classSpellLimit({ classId: "cleric", level: 5 }, "2014", mods({ wis: 3 }))?.count).toBe(8);
    expect(classSpellLimit({ classId: "wizard", level: 1 }, "2014", mods({ int: -2 }))?.count).toBe(1);
    expect(classSpellLimit({ classId: "paladin", level: 5 }, "2014", mods({ cha: 3 }))?.count).toBe(5);
    expect(classSpellLimit({ classId: "paladin", level: 1 }, "2014", mods({ cha: 3 }))?.count).toBe(0);
  });

  it("2014: bardo, hechicero, brujo y explorador tienen hechizos conocidos", () => {
    expect(classSpellLimit({ classId: "bard", level: 1 }, "2014", mods())).toEqual({ kind: "known", count: 4 });
    expect(classSpellLimit({ classId: "ranger", level: 1 }, "2014", mods())).toEqual({ kind: "known", count: 0 });
    expect(classSpellLimit({ classId: "sorcerer", level: 20 }, "2014", mods())).toEqual({ kind: "known", count: 15 });
  });
});

describe("conteo y bloqueos", () => {
  const entries = [
    { status: "prepared" as const, level: 1 },
    { status: "prepared" as const, level: 2 },
    { status: "known" as const, level: 3 },
    { status: "always" as const, level: 1 },
    { status: "prepared" as const, level: 0 },
  ];

  it("cuenta solo hechizos de nivel 1 o más que no sean 'siempre preparados'", () => {
    const counts = spellCounts(entries, [{ kind: "prepared", count: 2 }]);
    expect(counts.prepared).toEqual({ used: 2, limit: 2 });
    expect(counts.known).toBeNull();
  });

  it("no deja preparar más del límite, pero sí trucos y quitar preparados", () => {
    const counts = spellCounts(entries, [{ kind: "prepared", count: 2 }]);
    expect(checkStatusChange(counts, "known", "prepared", 3)).toMatch(/2 de 2/);
    expect(checkStatusChange(counts, "known", "prepared", 0)).toBeNull();
    expect(checkStatusChange(counts, "prepared", "known", 1)).toBeNull();
    expect(
      checkStatusChange(spellCounts(entries, [{ kind: "prepared", count: 3 }]), "known", "prepared", 3),
    ).toBeNull();
  });

  it("con hechizos conocidos, no deja aprender más del límite", () => {
    const counts = spellCounts(entries, [{ kind: "known", count: 3 }]);
    expect(counts.known).toEqual({ used: 3, limit: 3 });
    expect(checkAddSpell(counts, 1)).toMatch(/3 de 3/);
    expect(checkAddSpell(counts, 0)).toBeNull();
  });

  it("en multiclase con clases que preparan, los conocidos solo se informan", () => {
    const counts = spellCounts(entries, [
      { kind: "known", count: 1 },
      { kind: "prepared", count: 5 },
    ]);
    expect(counts.enforceKnown).toBe(false);
    expect(checkAddSpell(counts, 1)).toBeNull();
  });
});
