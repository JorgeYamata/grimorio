import {
  characterSchema,
  defaultCombat,
  defaultCurrency,
  defaultHouseRules,
  defaultProficiencies,
  defaultSpellcasting,
  type Character,
} from "./character";

// Agrega los campos que le faltan a un personaje guardado con un formato viejo.
// Nunca lanza errores: solo completa datos, para que la base de datos siempre pueda abrirse.
// Las migraciones se aplican en orden: v1 → v2 → v3 → v4.
export function upgradeToCurrent(raw: Record<string, unknown>): Record<string, unknown> {
  const data = { ...raw };

  // Versión 1 → 2: competencias y datos de combate.
  if (data.schemaVersion === undefined || data.schemaVersion === 1) {
    data.proficiencies ??= defaultProficiencies();
    data.combat ??= defaultCombat();
    data.schemaVersion = 2;
  }

  // Versión 2 → 3: inventario, monedas, reglas de carga y bonificador extra de CA.
  if (data.schemaVersion === 2) {
    data.inventory ??= [];
    data.currency ??= defaultCurrency();
    data.houseRules ??= defaultHouseRules();
    data.combat = { acMisc: 0, ...(data.combat as Record<string, unknown>) };
    data.schemaVersion = 3;
  }

  // Versión 3 → 4: lanzamiento de conjuros e inspiración.
  if (data.schemaVersion === 3) {
    const classes = (data.classes as Record<string, unknown>[] | undefined) ?? [];
    data.classes = classes.map((characterClass) => ({ casterType: "none", spellAbility: null, ...characterClass }));
    data.spellcasting ??= defaultSpellcasting();
    data.inspiration ??= 0;
    data.houseRules = { maxInspiration: 1, ...(data.houseRules as Record<string, unknown>) };
    data.schemaVersion = 4;
  }

  return data;
}

// Convierte y valida. Se usará también al importar personajes desde archivos (Etapa 9).
export function migrateCharacter(raw: unknown): Character {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Los datos no son un personaje válido.");
  }
  return characterSchema.parse(upgradeToCurrent(raw as Record<string, unknown>));
}