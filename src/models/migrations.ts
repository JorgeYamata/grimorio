import { characterSchema, defaultCombat, defaultProficiencies, type Character } from "./character";

// Agrega los campos que le faltan a un personaje guardado con un formato viejo.
// Nunca lanza errores: solo completa datos, para que la base de datos siempre pueda abrirse.
export function upgradeToCurrent(raw: Record<string, unknown>): Record<string, unknown> {
  const data = { ...raw };

  // Versión 1 → 2: se agregan competencias y datos de combate.
  if (data.schemaVersion === undefined || data.schemaVersion === 1) {
    data.proficiencies ??= defaultProficiencies();
    data.combat ??= defaultCombat();
    data.schemaVersion = 2;
  }

  return data;
}

// Convierte y valida. Se usará también al importar personajes desde archivos (Etapa 8).
export function migrateCharacter(raw: unknown): Character {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Los datos no son un personaje válido.");
  }
  return characterSchema.parse(upgradeToCurrent(raw as Record<string, unknown>));
}