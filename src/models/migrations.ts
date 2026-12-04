import { findClass, matchClassId } from "../content/characterOptions";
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
// Las migraciones se aplican en orden: v1 → v2 → v3 → v4 → v5 → v6.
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

  // Versión 4 → 5: catálogo de clases, especies y trasfondos, aumentos de característica,
  // dotes, dados de golpe y modo de progresión. Las clases escritas a mano se enlazan al catálogo.
  if (data.schemaVersion === 4) {
    const edition = data.edition === "2014" ? "2014" : "2024";
    const classes = (data.classes as Record<string, unknown>[] | undefined) ?? [];
    data.classes = classes.map((characterClass) => {
      const classId = typeof characterClass.name === "string" ? matchClassId(characterClass.name) : null;
      const definition = findClass(edition, classId);
      return { classId, hitDie: definition?.hitDie ?? 8, ...characterClass };
    });
    data.speciesId ??= null;
    data.backgroundId ??= null;
    data.abilityBonuses ??= [];
    data.feats ??= [];
    data.levelMode ??= "xp";
    data.combat = {
      hitDiceUsed: { d6: 0, d8: 0, d10: 0, d12: 0 },
      ...(data.combat as Record<string, unknown>),
    };
    data.schemaVersion = 5;
  }

  // Versión 5 → 6: mesa cuyo DM controla la XP (al principio, ninguna).
  if (data.schemaVersion === 5) {
    data.dmTable ??= null;
    data.schemaVersion = 6;
  }

  return data;
}

// Convierte y valida. Se usa también al importar personajes desde archivos (models/backup.ts).
export function migrateCharacter(raw: unknown): Character {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Los datos no son un personaje válido.");
  }
  return characterSchema.parse(upgradeToCurrent(raw as Record<string, unknown>));
}