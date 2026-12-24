import { describe, expect, it, vi } from "vitest";
import { CURRENT_SCHEMA_VERSION, defaultCharacterData, type Character } from "../models/character";

vi.mock("./supabaseClient", () => ({ supabase: null }));

const { applyCombatState, combatState } = await import("./combatLive");

const sheet: Character = {
  ...defaultCharacterData(),
  id: "c1",
  schemaVersion: CURRENT_SCHEMA_VERSION,
  edition: "2014",
  name: "Ullr",
  classes: [],
  species: "",
  background: "",
  alignment: "",
  createdAt: "",
  updatedAt: "",
  deletedAt: null,
};

describe("combate en vivo", () => {
  it("lleva los PG, estados y concentración de una copia a otra", () => {
    const player: Character = {
      ...sheet,
      combat: { ...sheet.combat, hpCurrent: 7, hpMax: 30, hpTemp: 2, conditions: ["prone"] },
      spellcasting: { ...sheet.spellcasting, concentration: "srd51:bless" },
    };
    const dmCopy = applyCombatState(sheet, combatState(player));
    expect(dmCopy.combat.hpCurrent).toBe(7);
    expect(dmCopy.combat.hpTemp).toBe(2);
    expect(dmCopy.combat.conditions).toEqual(["prone"]);
    expect(dmCopy.spellcasting.concentration).toBe("srd51:bless");
    expect(dmCopy.name).toBe("Ullr");
  });
});
