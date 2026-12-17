import { describe, expect, it } from "vitest";
import { CURRENT_SCHEMA_VERSION, defaultCharacterData, type Character } from "./character";
import {
  callLinkLabel,
  cleanCallLink,
  editionAllowed,
  formatInviteCode,
  gameTableSchema,
  hpPercent,
  hpState,
  inviteLink,
  inviteMessage,
  isValidInviteCode,
  normalizeInviteCode,
  summarizeCharacter,
  whatsappShareUrl,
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
      classes: [
        {
          classId: "paladin",
          name: "Paladín",
          subclass: "",
          level: 3,
          casterType: "half",
          spellAbility: "cha",
          hitDie: 10,
        },
      ],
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
    expect(summary).toMatchObject({
      name: "Elara",
      level: 3,
      hpCurrent: 12,
      hpMax: 28,
      inspiration: 1,
      deleted: false,
    });
    expect(summary.armorClass).toBe(10); // sin armadura, DES 10
    expect(summary.passivePerception).toBe(10);
    expect(summary.conditions).toEqual(["poisoned"]);
  });
});

describe("invitaciones y llamada", () => {
  it("arma el enlace directo a Unirme", () => {
    expect(inviteLink("abc-123", "https://jorgeyamata.github.io/grimorio/")).toBe(
      "https://jorgeyamata.github.io/grimorio/#/unirse/ABC123",
    );
  });

  it("el texto de WhatsApp lleva el enlace y el código", () => {
    const text = inviteMessage("Strahd", "ABC123", "https://x/#/unirse/ABC123");
    expect(text).toContain("https://x/#/unirse/ABC123");
    expect(text).toContain("ABC-123");
    expect(whatsappShareUrl(text)).toMatch(/^https:\/\/wa\.me\/\?text=/);
  });

  it("solo acepta enlaces de llamada https", () => {
    expect(cleanCallLink("  https://call.whatsapp.com/video/AbCd ")).toBe("https://call.whatsapp.com/video/AbCd");
    expect(cleanCallLink("http://call.whatsapp.com/x")).toBeNull();
    expect(cleanCallLink("javascript:alert(1)")).toBeNull();
    expect(cleanCallLink("no es enlace")).toBeNull();
    expect(callLinkLabel("https://call.whatsapp.com/video/x")).toBe("WhatsApp");
    expect(callLinkLabel("https://meet.google.com/abc")).toBe("Google Meet");
  });

  it("las mesas sin la columna nueva no truenan", () => {
    const table = gameTableSchema.parse({
      id: "t",
      name: "Mesa",
      edition: "mixed",
      dm: "u",
      dm_name: "DM",
      invite_code: "ABC123",
      created_at: "2026-01-01",
    });
    expect(table.call_link).toBeNull();
  });
});

describe("salud del grupo", () => {
  it("clasifica los PG", () => {
    expect(hpState(20, 20)).toBe("healthy");
    expect(hpState(15, 20)).toBe("hurt");
    expect(hpState(10, 20)).toBe("bloodied");
    expect(hpState(0, 20)).toBe("down");
  });

  it("calcula el porcentaje de la barra sin salirse", () => {
    expect(hpPercent(10, 20)).toBe(50);
    expect(hpPercent(-3, 20)).toBe(0);
    expect(hpPercent(25, 20)).toBe(100);
    expect(hpPercent(5, 0)).toBe(0);
  });
});
