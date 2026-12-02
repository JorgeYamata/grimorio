import { z } from "zod";
import type { Character } from "./character";
import { migrateCharacter } from "./migrations";
import { spellSchema, type Spell } from "./spell";

// Formato de los archivos .json que exporta Grimorio.
// "formatVersion" es la versión del archivo (no la del personaje): si algún día cambia la forma
// del archivo, se sube este número y se sabe cómo leer los viejos.
export const BACKUP_APP = "grimorio";
export const BACKUP_FORMAT_VERSION = 1;

export const backupKindSchema = z.enum(["character", "backup"]); // un personaje o copia completa
export type BackupKind = z.infer<typeof backupKindSchema>;

// Solo se revisa el "sobre" del archivo. Cada personaje y hechizo se valida por separado,
// para que un personaje dañado no impida importar los demás.
const backupEnvelopeSchema = z.object({
  app: z.literal(BACKUP_APP, { error: "Este archivo no es una copia de Grimorio." }),
  formatVersion: z.number().int().min(1),
  kind: backupKindSchema,
  exportedAt: z.string(),
  characters: z.array(z.unknown()),
  spells: z.array(z.unknown()).default([]),
});

export interface BackupFile {
  app: typeof BACKUP_APP;
  formatVersion: number;
  kind: BackupKind;
  exportedAt: string;
  characters: Character[];
  spells: Spell[];
}

export interface ParsedBackup {
  kind: BackupKind;
  exportedAt: string;
  characters: Character[];
  spells: Spell[];
  errors: string[]; // lo que no se pudo leer, explicado para el usuario
}

export function createBackupFile(
  kind: BackupKind,
  characters: Character[],
  spells: Spell[],
  exportedAt = new Date().toISOString(),
): BackupFile {
  return { app: BACKUP_APP, formatVersion: BACKUP_FORMAT_VERSION, kind, exportedAt, characters, spells };
}

// Hechizos personalizados que usan estos personajes (los del SRD ya vienen dentro de la app).
export function spellsUsedBy(characters: Character[], customSpells: Spell[]): Spell[] {
  const used = new Set(characters.flatMap((character) => character.spellcasting.spells.map((entry) => entry.spellId)));
  return customSpells.filter((spell) => used.has(spell.id));
}

// Lee el texto de un archivo. Lanza error solo si el archivo entero es inválido;
// los personajes o hechizos dañados se reportan en "errors" y se omiten.
export function parseBackupFile(text: string): ParsedBackup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("El archivo no es un JSON válido. ¿Seguro que es una copia de Grimorio?");
  }

  const envelope = backupEnvelopeSchema.safeParse(json);
  if (!envelope.success) {
    throw new Error(envelope.error.issues[0]?.message ?? "Este archivo no es una copia de Grimorio.");
  }
  if (envelope.data.formatVersion > BACKUP_FORMAT_VERSION) {
    throw new Error("Esta copia se creó con una versión más nueva de Grimorio. Actualiza la app para leerla.");
  }

  const errors: string[] = [];
  const characters: Character[] = [];
  envelope.data.characters.forEach((raw, index) => {
    try {
      characters.push(migrateCharacter(raw)); // también convierte formatos viejos
    } catch (error) {
      errors.push(`Personaje ${index + 1} (${nameOf(raw)}): ${describeError(error)}`);
    }
  });

  const spells: Spell[] = [];
  envelope.data.spells.forEach((raw, index) => {
    const result = spellSchema.safeParse(raw);
    if (!result.success) {
      errors.push(`Hechizo ${index + 1} (${nameOf(raw)}): ${result.error.issues[0]?.message ?? "datos inválidos"}`);
    } else if (!result.data.id.startsWith("custom:")) {
      errors.push(`Hechizo "${result.data.name}": solo se importan hechizos personalizados.`);
    } else {
      spells.push(result.data);
    }
  });

  return { kind: envelope.data.kind, exportedAt: envelope.data.exportedAt, characters, spells, errors };
}

function nameOf(raw: unknown): string {
  if (typeof raw === "object" && raw !== null && "name" in raw && typeof raw.name === "string") return raw.name;
  return "sin nombre";
}

function describeError(error: unknown): string {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    return issue ? `${issue.path.join(".") || "datos"}: ${issue.message}` : "datos inválidos";
  }
  return error instanceof Error ? error.message : "datos inválidos";
}

// "grimorio-elara-vientoalto-2026-12-01.json" (sin acentos ni espacios, para que funcione en cualquier sistema).
export function backupFileName(kind: BackupKind, exportedAt: string, characterName = ""): string {
  const date = exportedAt.slice(0, 10);
  const slug = characterName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const middle = kind === "character" ? slug || "personaje" : "copia-completa";
  return `grimorio-${middle}-${date}.json`;
}
