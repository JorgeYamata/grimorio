import { describe, expect, it } from "vitest";
import { CURRENT_SCHEMA_VERSION, defaultCharacterData, type Character } from "./character";
import {
  editionAllowed,
  formatInviteCode,
  isValidInviteCode,
  normalizeInviteCode,
  summarizeCharacter,
} from "./gameTable";

describe("códigos de invitación", () => {
  it("limpia lo que escribe el jugador", () => {
    expect(normalizeInviteCode(" abc-23x ")).toBe("ABC23X");
  });

  it("solo acepta 6 caracteres del alfabeto sin letras confusas", () => {
    expect(isValidInviteCode("ABC23X")).toBe(true);
    expect(isValidInviteCode("ABC23")).toBe(false);
    expect(isValidInviteCode("ABC0OX")).toBe(false); // 0 y O no se usan
    expect(isValidInviteCode("ABC1IL")).toBe(false); // 1, I y L tampoco
  });

  it("se muestra en dos grupos para dictarlo fácil", () => {
    expect(formatInviteCode("ABC23X")).toBe("ABC-23X");
  });
});

describe("ediciones permitidas", () => {
  it("una mesa mixta acepta personajes 2014 y 2024", () => {
    expect(editionAllowed("mixed", "2014")).toBe(true);
    expect(editionAllowed("mixed", "2024")).toBe(true);
  });

  it("una mesa de una sola edición solo acepta esa", () => {
    expect(editionAllowed("2024", "2024")).toBe(true);
    expect(editionAllowed("2024", "2014")).toBe(false);
  });
});

describe("resumen para el DM", () => {
  it("toma PG, CA, percepción y estado del personaje", () => {
    const base = defaultCharacterData();
    const character = {
      ...base,
      id: "c1",
      schemaVersion: CURRENT_SCHEMA_VERSION,
      edition: "2024",
      name: "Elara",
      classes: [{ classId: "paladin", name: "Paladín", subclass: "", level: 3, casterType: "half", spellAbility: "cha", hitDie: 10 }],
      species: "Tiefling",
      background: "",
      alignment: "",
      combat: { ...base.combat, hpMax: 28, hpCurrent: 12, conditions: ["poisoned"] },
      inspiration: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      deletedAt: null,
    } as Character;

    const summary = summarizeCharacter(character);
    expect(summary).toMatchObject({ name: "Elara", level: 3, hpCurrent: 12, hpMax: 28, inspiration: 1, deleted: false });
    expect(summary.armorClass).toBe(10); // sin armadura, DES 10
    expect(summary.passivePerception).toBe(10);
    expect(summary.conditions).toEqual(["poisoned"]);
  });
});
