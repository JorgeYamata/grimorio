import type { Character } from "../../models/character";
import { longRestSpells, shortRestSpells } from "../../models/spellbook";
import { longRest } from "./hitPoints";

// Descanso largo: PG, temporales, salvaciones contra muerte, agotamiento y todos los espacios de conjuro.
export function longRestChanges(
  character: Pick<Character, "combat" | "spellcasting">,
): Pick<Character, "combat" | "spellcasting"> {
  return {
    combat: longRest(character.combat),
    spellcasting: longRestSpells(character.spellcasting),
  };
}

// Descanso corto: recupera los espacios de pacto del brujo.
// (Gastar dados de golpe para curarse llegará en la Etapa 7.)
export function shortRestChanges(character: Pick<Character, "spellcasting">): Pick<Character, "spellcasting"> {
  return { spellcasting: shortRestSpells(character.spellcasting) };
}