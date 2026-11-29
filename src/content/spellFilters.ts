import type { Edition } from "../models/character";
import type { Spell, SpellClass, SpellSchool } from "../models/spell";

export interface SpellFilters {
  text: string;
  edition: Edition | "all";
  level: number | "all";
  school: SpellSchool | "all";
  spellClass: SpellClass | "all";
  concentration: boolean; // true = solo hechizos de concentración
  ritual: boolean; // true = solo rituales
}

export const emptySpellFilters: SpellFilters = {
  text: "",
  edition: "all",
  level: "all",
  school: "all",
  spellClass: "all",
  concentration: false,
  ritual: false,
};

// Quita acentos y mayúsculas para que "curacion" encuentre "curación".
export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// Filtra y ordena por nivel y luego por nombre.
export function filterSpells(spells: Spell[], filters: SpellFilters): Spell[] {
  const query = normalizeText(filters.text);

  return spells
    .filter(
      (spell) =>
        (query === "" || normalizeText(spell.name).includes(query)) &&
        (filters.edition === "all" || spell.edition === filters.edition) &&
        (filters.level === "all" || spell.level === filters.level) &&
        (filters.school === "all" || spell.school === filters.school) &&
        (filters.spellClass === "all" || spell.classes.includes(filters.spellClass)) &&
        (!filters.concentration || spell.concentration) &&
        (!filters.ritual || spell.ritual),
    )
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "es"));
}