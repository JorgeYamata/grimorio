import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";
import { computeStats } from "../rules/characterStats";
import {
  CURRENT_SCHEMA_VERSION,
  defaultCharacterData,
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

  it("rellena los campos nuevos con su valor por defecto (armas, críticos, recursos, tiradas)", async () => {
    const old = new Dexie("grimorio");
    old
      .version(8)
      .stores({ characters: "id, updatedAt", spells: "id, edition", tombstones: "key, table", meta: "key" });
    await old.open();
    const { resourcesUsed: _r, houseRules: _h, ...data } = defaultCharacterData();
    void _r;
    void _h;
    await old.table("characters").put({
      ...data,
      id: "vieja",
      schemaVersion: CURRENT_SCHEMA_VERSION,
      edition: "2014",
      name: "Vieja",
      classes: [
        {
          name: "Guerrero",
          classId: "fighter",
          subclass: "",
          level: 2,
          hitDie: 10,
          casterType: "none",
          spellAbility: null,
        },
      ],
      species: "",
      background: "",
      alignment: "",
      houseRules: { encumbrance: "off", maxInspiration: 1 },
      inventory: [
        {
          id: "i1",
          name: "Espada",
          category: "weapon",
          quantity: 1,
          weight: 3,
          value: 15,
          equipped: true,
          attuned: false,
          charges: null,
          armor: null,
          acBonus: 0,
        },
      ],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    await old.table("spells").put({
      id: "custom:x",
      edition: "2014",
      source: "Personalizado",
      name: "Chispa",
      level: 0,
      school: "evocation",
      castingTime: "1 acción",
      range: "30 pies",
      components: { verbal: true, somatic: false, material: false, materialDescription: "" },
      duration: "Instantánea",
      concentration: false,
      ritual: false,
      classes: [],
      description: "",
      higherLevels: "",
    });
    old.close();

    const { db } = await import("./database");
    await db.open();
    const character = await db.characters.get("vieja");
    expect(character?.resourcesUsed).toEqual({});
    expect(character?.houseRules.critical).toBe("double");
    expect(character?.inventory[0].weapon).toBeNull();
    const spell = await db.spells.get("custom:x");
    expect(spell?.effect).toBeNull();
  });
});
