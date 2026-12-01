import type { Edition } from "../models/character";
import type { Spell } from "../models/spell";
import { SRD_SPELLS } from "./srd/spells";

// Catálogo de hechizos disponible. En la Etapa 6.4 se sumarán los hechizos personalizados.
const spellsById = new Map(SRD_SPELLS.map((spell) => [spell.id, spell]));

export function findSpell(id: string): Spell | undefined {
  return spellsById.get(id);
}

// Un personaje solo ve hechizos de su edición, para no mezclar reglas.
export function catalogForEdition(edition: Edition): Spell[] {
  return SRD_SPELLS.filter((spell) => spell.edition === edition);
}