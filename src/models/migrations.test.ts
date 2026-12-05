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

const v2Character = {
  ...v1Character,
  schemaVersion: 2,
  proficiencies: { saves: ["wis", "cha"], skills: [{ id: "insight", level: "proficient" }] },
  combat: {
    hpMax: 70,
    hpCurrent: 70,
    hpTemp: 0,
    speed: 30,
    deathSaves: { successes: 0, failures: 0 },
    conditions: ["poisoned"],
    exhaustion: 0,
  },
};

const v3Character = {
  ...v2Character,
  schemaVersion: 3,
  combat: { ...v2Character.combat, acMisc: 1 },
  inventory: [],
  currency: { cp: 0, sp: 30, ep: 0, gp: 150, pp: 0 },
  houseRules: { encumbrance: "variant" },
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

  it("convierte un personaje de la versión 2 conservando competencias y combate", () => {
    const migrated = migrateCharacter(v2Character);

    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.proficiencies.saves).toEqual(["wis", "cha"]);
    expect(migrated.combat.hpMax).toBe(70);
    expect(migrated.combat.conditions).toEqual(["poisoned"]);
    expect(migrated.combat.acMisc).toBe(0);
    expect(migrated.inventory).toEqual([]);
    expect(migrated.currency.gp).toBe(0);
    expect(migrated.houseRules.encumbrance).toBe("off");
  });

  it("convierte un personaje de la versión 3 conservando inventario, monedas y reglas", () => {
    const migrated = migrateCharacter(v3Character);

    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.combat.acMisc).toBe(1);
    expect(migrated.currency.gp).toBe(150);
    expect(migrated.houseRules).toEqual({ encumbrance: "variant", maxInspiration: 1, critical: "double" });
    expect(migrated.classes[0]).toMatchObject({ name: "Clérigo", casterType: "none", spellAbility: null });
    expect(migrated.spellcasting.slotsUsed).toHaveLength(9);
    expect(migrated.inspiration).toBe(0);
  });

  it("convierte un personaje de la versión 4 enlazando su clase al catálogo", () => {
    const v4Character = {
      ...v3Character,
      schemaVersion: 4,
      classes: [{ name: "Clérigo", subclass: "", level: 10, casterType: "full", spellAbility: "wis" }],
      spellcasting: { spells: [], slotsUsed: [1, 0, 0, 0, 0, 0, 0, 0, 0], pactSlotsUsed: 0, concentration: null },
      inspiration: 1,
      houseRules: { encumbrance: "variant", maxInspiration: 1 },
    };
    const migrated = migrateCharacter(v4Character);

    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.classes[0]).toMatchObject({ name: "Clérigo", classId: "cleric", hitDie: 8, casterType: "full" });
    expect(migrated.spellcasting.slotsUsed[0]).toBe(1);
    expect(migrated.inspiration).toBe(1);
    expect(migrated.combat.hitDiceUsed).toEqual({ d6: 0, d8: 0, d10: 0, d12: 0 });
    expect(migrated).toMatchObject({ abilityBonuses: [], feats: [], levelMode: "xp", speciesId: null });
    expect(migrated.dmTable).toBeNull(); // v5 → v6: ningún DM controla su XP al principio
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