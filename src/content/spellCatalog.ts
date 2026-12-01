import type { Edition } from "../models/character";
import type { Spell } from "../models/spell";
import { SRD_SPELLS } from "./srd/spells";

export interface SpellCatalog {
  all: Spell[];
  find: (id: string) => Spell | undefined;
  forEdition: (edition: Edition) => Spell[];
}

export function isCustomSpell(spell: Spell): boolean {
  return spell.id.startsWith("custom:");
}

// Une los hechizos del SRD (incluidos en la app) con los personalizados del usuario.
export function buildCatalog(customSpells: Spell[]): SpellCatalog {
  const all = [...SRD_SPELLS, ...customSpells];
  const byId = new Map(all.map((spell) => [spell.id, spell]));

  return {
    all,
    find: (id) => byId.get(id),
    // Un personaje solo ve hechizos de su edición, para no mezclar reglas.
    forEdition: (edition) => all.filter((spell) => spell.edition === edition),
  };
}
