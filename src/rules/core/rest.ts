import type { Character } from "../../models/character";
import { longRestSpells, shortRestSpells } from "../../models/spellbook";
import { hitDiceTotals, recoverHitDice } from "./hitDice";
import { longRest } from "./hitPoints";

// Descanso largo: PG, temporales, salvaciones contra muerte, agotamiento, todos los espacios de conjuro
// y dados de golpe (2014: la mitad; 2024: todos).
export function longRestChanges(
  character: Pick<Character, "combat" | "spellcasting" | "classes" | "edition">,
): Pick<Character, "combat" | "spellcasting"> {
  const combat = longRest(character.combat);
  return {
    combat: {
      ...combat,
      hitDiceUsed: recoverHitDice(combat.hitDiceUsed, hitDiceTotals(character.classes), character.edition),
    },
    spellcasting: longRestSpells(character.spellcasting),
  };
}

// Descanso corto: recupera los espacios de pacto del brujo.
// Los dados de golpe se gastan uno por uno desde la pestaña Combate.
export function shortRestChanges(character: Pick<Character, "spellcasting">): Pick<Character, "spellcasting"> {
  return { spellcasting: shortRestSpells(character.spellcasting) };
}