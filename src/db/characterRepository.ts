import { addTombstone, db } from "./database";
import { totalLevel, withConHitPoints, withHpBonus } from "../rules/core/hitPointBonus";
import { proficiencyBonus } from "../rules/core/proficiency";
import {
  CURRENT_SCHEMA_VERSION,
  characterSchema,
  defaultCharacterData,
  newCharacterInputSchema,
  type Character,
  type NewCharacterInput,
} from "../models/character";

type EditableFields = Partial<Omit<Character, "id" | "schemaVersion" | "createdAt">>;

function now(): string {
  return new Date().toISOString();
}

async function requireCharacter(id: string): Promise<Character> {
  const character = await db.characters.get(id);
  if (!character) {
    throw new Error(`No existe el personaje con id ${id}`);
  }
  return character;
}

// "extras" permite empezar con datos del catálogo (salvaciones, PG, velocidad, aumentos, dote de origen…).
// Valida y suma (o resta) a los PG máximos los PG extra de dotes y especie, y los cambios de CON.
function applyHpBonus(data: unknown): Character {
  const character = characterSchema.parse(data);
  return withConHitPoints(withHpBonus(character, proficiencyBonus(totalLevel(character.classes))));
}

export async function createCharacter(input: NewCharacterInput, extras: EditableFields = {}): Promise<Character> {
  const data = newCharacterInputSchema.parse(input);
  const timestamp = now();

  const character = applyHpBonus({
    ...defaultCharacterData(),
    ...data,
    ...extras,
    id: crypto.randomUUID(),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  });

  await db.characters.add(character);
  return character;
}

export async function getCharacter(id: string): Promise<Character | undefined> {
  return db.characters.get(id);
}

export async function listCharacters(): Promise<Character[]> {
  const all = await db.characters.toArray();
  return all.filter((character) => character.deletedAt === null).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listTrash(): Promise<Character[]> {
  const all = await db.characters.toArray();
  return all.filter((character) => character.deletedAt !== null);
}

// Valida antes de guardar: si los cambios son inválidos, no se guarda nada.
export async function updateCharacter(id: string, changes: EditableFields): Promise<Character> {
  const stored = await requireCharacter(id);
  // Personajes de antes: se anota la CON con la que tienen sus PG ANTES de aplicar el cambio,
  // así un aumento de CON en este mismo cambio sí ajusta los PG.
  const current = stored.hpConModApplied === null ? withConHitPoints(stored) : stored;

  const updated = applyHpBonus({
    ...current,
    ...changes,
    id: current.id,
    schemaVersion: current.schemaVersion,
    createdAt: current.createdAt,
    updatedAt: now(),
  });

  await db.characters.put(updated);
  return updated;
}

export async function duplicateCharacter(id: string): Promise<Character> {
  const original = await requireCharacter(id);
  const timestamp = now();

  const copy = characterSchema.parse({
    ...structuredClone(original),
    id: crypto.randomUUID(),
    name: `${original.name} (copia)`.slice(0, 80),
    dmTable: null, // la copia no está enlazada a ninguna mesa
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  });

  await db.characters.add(copy);
  return copy;
}

export async function moveToTrash(id: string): Promise<Character> {
  return updateCharacter(id, { deletedAt: now() });
}

export async function restoreFromTrash(id: string): Promise<Character> {
  return updateCharacter(id, { deletedAt: null });
}

// Solo se puede borrar para siempre algo que ya está en la papelera.
export async function deleteForever(id: string): Promise<void> {
  const character = await requireCharacter(id);
  if (character.deletedAt === null) {
    throw new Error("Primero mueve el personaje a la papelera.");
  }
  await db.transaction("rw", db.characters, db.tombstones, async () => {
    await db.characters.delete(id);
    await addTombstone("characters", id); // para borrarlo también de la nube
  });
}
