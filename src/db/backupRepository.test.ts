import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { parseBackupFile } from "../models/backup";
import type { CustomSpellInput } from "../models/spell";
import { addSpell } from "../models/spellbook";
import { exportCharacter, exportEverything, importBackup, previewImport } from "./backupRepository";
import { createCharacter, getCharacter, listCharacters, updateCharacter } from "./characterRepository";
import { db } from "./database";
import { createCustomSpell } from "./spellRepository";

const spellInput: CustomSpellInput = {
  edition: "2024",
  name: "Llamarada del dragón",
  level: 2,
  school: "evocation",
  castingTime: "1 acción",
  range: "30 pies",
  components: { verbal: true, somatic: true, material: false },
  duration: "Instantánea",
  concentration: false,
  ritual: false,
  classes: ["sorcerer"],
  description: "Hechizo de prueba.",
};

const elaraInput = { edition: "2024" as const, name: "Elara", classes: [{ name: "Hechicera", level: 3 }] };

// Simula guardar el archivo y volver a abrirlo.
const roundTrip = (file: object) => parseBackupFile(JSON.stringify(file));

beforeEach(async () => {
  await db.characters.clear();
  await db.spells.clear();
});

describe("exportar", () => {
  it("un personaje lleva solo los hechizos personalizados que usa", async () => {
    const used = await createCustomSpell(spellInput);
    await createCustomSpell({ ...spellInput, name: "Otro hechizo" });
    const elara = await createCharacter(elaraInput);
    await updateCharacter(elara.id, { spellcasting: addSpell(elara.spellcasting, used.id) });

    const file = await exportCharacter(elara.id);
    expect(file.kind).toBe("character");
    expect(file.characters.map((c) => c.name)).toEqual(["Elara"]);
    expect(file.spells.map((s) => s.id)).toEqual([used.id]);
  });

  it("la copia completa incluye todo", async () => {
    await createCharacter(elaraInput);
    await createCharacter({ ...elaraInput, name: "Vientoalto" });
    await createCustomSpell(spellInput);

    const file = await exportEverything();
    expect(file.kind).toBe("backup");
    expect(file.characters).toHaveLength(2);
    expect(file.spells).toHaveLength(1);
  });
});

describe("importar", () => {
  it("en un dispositivo vacío agrega personajes y hechizos", async () => {
    const spell = await createCustomSpell(spellInput);
    const elara = await createCharacter(elaraInput);
    await updateCharacter(elara.id, { spellcasting: addSpell(elara.spellcasting, spell.id) });
    const parsed = roundTrip(await exportCharacter(elara.id));

    await db.characters.clear();
    await db.spells.clear();

    expect((await previewImport(parsed))[0].status).toBe("new");
    const result = await importBackup(parsed, "skip");
    expect(result).toMatchObject({ added: 1, spellsAdded: 1 });
    expect((await getCharacter(elara.id))?.name).toBe("Elara");
    expect(await db.spells.get(spell.id)).toBeDefined();
  });

  it("si ya existe: omitir no cambia nada", async () => {
    const elara = await createCharacter(elaraInput);
    const parsed = roundTrip(await exportCharacter(elara.id));
    await updateCharacter(elara.id, { name: "Elara editada" });

    const preview = await previewImport(parsed);
    expect(preview[0]).toMatchObject({ status: "exists", existingName: "Elara editada", incomingIsNewer: false });

    const result = await importBackup(parsed, "skip");
    expect(result.skipped).toBe(1);
    expect((await getCharacter(elara.id))?.name).toBe("Elara editada");
  });

  it("si ya existe: reemplazar pone la versión del archivo", async () => {
    const elara = await createCharacter(elaraInput);
    const parsed = roundTrip(await exportCharacter(elara.id));
    await updateCharacter(elara.id, { name: "Elara editada" });

    expect((await importBackup(parsed, "replace")).replaced).toBe(1);
    expect((await getCharacter(elara.id))?.name).toBe("Elara");
  });

  it("si ya existe: copia crea otro personaje y conserva el tuyo", async () => {
    const elara = await createCharacter(elaraInput);
    const parsed = roundTrip(await exportCharacter(elara.id));

    expect((await importBackup(parsed, "copy")).copied).toBe(1);
    const names = (await listCharacters()).map((c) => c.name).sort();
    expect(names).toEqual(["Elara", "Elara (importado)"]);
  });
});
