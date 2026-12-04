import { createBackupFile, spellsUsedBy, type BackupFile, type ParsedBackup } from "../models/backup";
import { characterSchema, type Character } from "../models/character";
import type { Spell } from "../models/spell";
import { db } from "./database";

// Un personaje con los hechizos personalizados que usa, para que el archivo funcione en otro dispositivo.
export async function exportCharacter(id: string): Promise<BackupFile> {
  const character = await db.characters.get(id);
  if (!character) throw new Error("No existe ese personaje.");
  const customSpells = await db.spells.toArray();
  return createBackupFile("character", [character], spellsUsedBy([character], customSpells));
}

// Todo: personajes (también los de la papelera) y todos los hechizos personalizados.
export async function exportEverything(): Promise<BackupFile> {
  const [characters, spells] = await Promise.all([db.characters.toArray(), db.spells.toArray()]);
  return createBackupFile("backup", characters, spells);
}

// Qué pasará con cada personaje antes de importar, para mostrarlo en pantalla.
export type ImportStatus = "new" | "exists";

export interface ImportPreviewEntry {
  character: Character;
  status: ImportStatus;
  existingName?: string;
  incomingIsNewer?: boolean; // el del archivo se modificó después que el que ya tienes
}

export async function previewImport(parsed: ParsedBackup): Promise<ImportPreviewEntry[]> {
  return Promise.all(
    parsed.characters.map(async (character) => {
      const existing = await db.characters.get(character.id);
      if (!existing) return { character, status: "new" as const };
      return {
        character,
        status: "exists" as const,
        existingName: existing.name,
        incomingIsNewer: character.updatedAt > existing.updatedAt,
      };
    }),
  );
}

// Qué hacer cuando un personaje del archivo ya existe en este dispositivo.
export type ConflictMode = "skip" | "replace" | "copy";

export interface ImportResult {
  added: number;
  replaced: number;
  copied: number;
  skipped: number;
  spellsAdded: number;
  spellsReplaced: number;
}

export async function importBackup(parsed: ParsedBackup, mode: ConflictMode): Promise<ImportResult> {
  const result: ImportResult = { added: 0, replaced: 0, copied: 0, skipped: 0, spellsAdded: 0, spellsReplaced: 0 };

  // Todo dentro de una transacción: si algo falla, no se guarda nada a medias.
  await db.transaction("rw", db.characters, db.spells, async () => {
    for (const spell of parsed.spells) {
      await importSpell(spell, mode, result);
    }

    for (const character of parsed.characters) {
      const existing = await db.characters.get(character.id);
      if (!existing) {
        await db.characters.add(character);
        result.added++;
      } else if (mode === "replace") {
        await db.characters.put(character);
        result.replaced++;
      } else if (mode === "copy") {
        await db.characters.add(asCopy(character));
        result.copied++;
      } else {
        result.skipped++;
      }
    }
  });

  return result;
}

async function importSpell(spell: Spell, mode: ConflictMode, result: ImportResult) {
  const existing = await db.spells.get(spell.id);
  if (!existing) {
    await db.spells.add(spell);
    result.spellsAdded++;
  } else if (mode === "replace") {
    await db.spells.put(spell);
    result.spellsReplaced++;
  }
  // En "omitir" y "copia" se conserva el hechizo que ya tienes: los personajes copiados siguen
  // apuntando al mismo id, así que verán tu versión.
}

function asCopy(character: Character): Character {
  const timestamp = new Date().toISOString();
  return characterSchema.parse({
    ...structuredClone(character),
    id: crypto.randomUUID(),
    name: `${character.name} (importado)`.slice(0, 80),
    dmTable: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}
