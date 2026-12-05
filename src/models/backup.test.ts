import { describe, expect, it } from "vitest";
import { backupFileName, BACKUP_FORMAT_VERSION, createBackupFile, parseBackupFile, spellsUsedBy } from "./backup";
import { CURRENT_SCHEMA_VERSION, defaultCharacterData, type Character } from "./character";
import type { Spell } from "./spell";

function character(overrides: Partial<Character> = {}): Character {
  return {
    ...defaultCharacterData(),
    id: "c1",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    edition: "2024",
    name: "Elara",
    classes: [{ classId: null, name: "Maga", subclass: "", level: 1, casterType: "full", spellAbility: "int", hitDie: 6 }],
    species: "",
    background: "",
    alignment: "",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  } as Character;
}

const spell: Spell = {
  id: "custom:abc",
  edition: "2024",
  source: "Personalizado",
  name: "Chispa casera",
  level: 0,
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
};

const toText = (value: unknown) => JSON.stringify(value);

describe("archivos de copia", () => {
  it("un archivo exportado se vuelve a leer igual", () => {
    const file = createBackupFile("backup", [character()], [spell], "2026-12-01T10:00:00.000Z");
    const parsed = parseBackupFile(toText(file));
    expect(parsed.errors).toEqual([]);
    expect(parsed.characters[0].name).toBe("Elara");
    expect(parsed.spells[0].id).toBe("custom:abc");
  });

  it("rechaza texto que no es JSON o que no es de Grimorio", () => {
    expect(() => parseBackupFile("hola")).toThrow(/JSON válido/);
    expect(() => parseBackupFile(toText({ app: "otra", characters: [] }))).toThrow(/no es una copia de Grimorio/);
  });

  it("rechaza archivos de una versión más nueva de la app", () => {
    const file = { ...createBackupFile("backup", [], []), formatVersion: BACKUP_FORMAT_VERSION + 1 };
    expect(() => parseBackupFile(toText(file))).toThrow(/más nueva/);
  });

  it("un personaje dañado se reporta y los demás sí se importan", () => {
    const file = createBackupFile("backup", [character(), { name: "Roto" } as unknown as Character], []);
    const parsed = parseBackupFile(toText(file));
    expect(parsed.characters).toHaveLength(1);
    expect(parsed.errors[0]).toContain("Roto");
  });

  it("convierte personajes guardados con formatos viejos", () => {
    const old = { ...character(), schemaVersion: 4 } as Record<string, unknown>;
    delete old.feats;
    delete old.abilityBonuses;
    const parsed = parseBackupFile(toText(createBackupFile("character", [old as unknown as Character], [])));
    expect(parsed.errors).toEqual([]);
    expect(parsed.characters[0].schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(parsed.characters[0].feats).toEqual([]);
  });

  it("no acepta hechizos del SRD como si fueran personalizados", () => {
    const file = createBackupFile("backup", [], [{ ...spell, id: "srd521:fireball" }]);
    const parsed = parseBackupFile(toText(file));
    expect(parsed.spells).toHaveLength(0);
    expect(parsed.errors).toHaveLength(1);
  });

  it("encuentra los hechizos personalizados que usa un personaje", () => {
    const withSpell = character({
      spellcasting: { ...character().spellcasting, spells: [{ spellId: "custom:abc", status: "known" }] },
    });
    expect(spellsUsedBy([withSpell], [spell, { ...spell, id: "custom:zzz" }]).map((s) => s.id)).toEqual(["custom:abc"]);
  });

  it("arma nombres de archivo sin acentos ni espacios", () => {
    expect(backupFileName("character", "2026-12-01T10:00:00Z", "Élara Vientoalto")).toBe(
      "grimorio-elara-vientoalto-2026-12-01.json",
    );
    expect(backupFileName("backup", "2026-12-01T10:00:00Z")).toBe("grimorio-copia-completa-2026-12-01.json");
  });
});
