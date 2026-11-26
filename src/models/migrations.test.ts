import { describe, expect, it } from "vitest";
import { CURRENT_SCHEMA_VERSION } from "./character";
import { migrateCharacter, upgradeToCurrent } from "./migrations";

const v1Character = {
  id: "abc",
  schemaVersion: 1,
  edition: "2024",
  name: "Yamata",
  classes: [{ name: "Clérigo", subclass: "", level: 10 }],
  species: "Aasimar",
  background: "",
  alignment: "",
  xp: 0,
  abilityScores: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 },
  notes: { appearance: "", backstory: "Historia", personal: "" },
  createdAt: "2026-11-24T00:00:00.000Z",
  updatedAt: "2026-11-24T00:00:00.000Z",
  deletedAt: null,
};

describe("migraciones", () => {
  it("convierte un personaje de la versión 1 a la actual sin perder datos", () => {
    const migrated = migrateCharacter(v1Character);

    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.name).toBe("Yamata");
    expect(migrated.abilityScores.wis).toBe(16);
    expect(migrated.notes.backstory).toBe("Historia");
    expect(migrated.proficiencies).toEqual({ saves: [], skills: [] });
    expect(migrated.combat.hpMax).toBe(1);
  });

  it("no cambia un personaje que ya está en la versión actual", () => {
    const current = migrateCharacter(v1Character);
    expect(upgradeToCurrent(current)).toEqual(current);
  });

  it("rechaza datos que no son un personaje", () => {
    expect(() => migrateCharacter(null)).toThrow();
    expect(() => migrateCharacter({ name: "Sin datos" })).toThrow();
  });
});