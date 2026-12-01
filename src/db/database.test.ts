import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";
import { computeStats } from "../rules/characterStats";
import {
  CURRENT_SCHEMA_VERSION,
  defaultCombat,
  defaultCurrency,
  defaultHouseRules,
  defaultProficiencies,
  defaultSpellcasting,
} from "../models/character";

// Datos de combate tal como eran en el formato 4 (sin dados de golpe).
function withoutHitDice() {
  const { hitDiceUsed: _omit, ...rest } = defaultCombat();
  void _omit;
  return rest;
}

// Simula un personaje guardado con la versión 5 de la base (formato de personaje 4)
// y comprueba que al abrir la base actual se migra y se puede calcular.
describe("migración de la base de datos", () => {
  afterEach(async () => {
    const { db } = await import("./database");
    db.close();
    await Dexie.delete("grimorio");
  });

  it("actualiza los personajes viejos al abrir la base", async () => {
    const old = new Dexie("grimorio");
    old.version(5).stores({ characters: "id, updatedAt", spells: "id, edition" });
    await old.open();
    await old.table("characters").put({
      id: "yamata",
      schemaVersion: 4,
      edition: "2024",
      name: "Yamata",
      classes: [{ name: "Clérigo", subclass: "", level: 3, casterType: "full", spellAbility: "wis" }],
      species: "Humano",
      background: "Acólito",
      alignment: "",
      xp: 900,
      abilityScores: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 8 },
      proficiencies: defaultProficiencies(),
      combat: withoutHitDice(),
      inventory: [],
      currency: defaultCurrency(),
      houseRules: defaultHouseRules(),
      spellcasting: defaultSpellcasting(),
      inspiration: 0,
      createdAt: 1,
      updatedAt: 1,
    });
    old.close();

    const { db } = await import("./database");
    await db.open();
    const raw = await db.characters.get("yamata");
    expect(raw?.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(raw?.classes[0].classId).toBe("cleric");
    expect(() => computeStats(raw!)).not.toThrow();
  });
});
