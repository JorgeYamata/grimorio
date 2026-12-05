import type { Character } from "../../models/character";
import { longRestSpells, shortRestSpells } from "../../models/spellbook";
import { longRestResources, shortRestResources } from "./classFeatures";
import { hitDiceTotals, recoverHitDice } from "./hitDice";
import { longRest } from "./hitPoints";

// Descanso largo: PG, temporales, salvaciones contra muerte, agotamiento, todos los espacios de conjuro
// dados de golpe (2014: la mitad; 2024: todos) y todos los recursos de clase.
export function longRestChanges(
  character: Pick<Character, "combat" | "spellcasting" | "classes" | "edition">,
): Pick<Character, "combat" | "spellcasting" | "resourcesUsed"> {
  const combat = longRest(character.combat);
  return {
    combat: {
      ...combat,
      hitDiceUsed: recoverHitDice(combat.hitDiceUsed, hitDiceTotals(character.classes), character.edition),
    },
    spellcasting: longRestSpells(character.spellcasting),
    resourcesUsed: longRestResources(),
  };
}

// Descanso corto: recupera los espacios de pacto del brujo y los recursos de clase de descanso corto.
// Los dados de golpe se gastan uno por uno desde la pestaña Combate.
export function shortRestChanges(
  character: Pick<Character, "spellcasting" | "classes" | "edition" | "resourcesUsed">,
): Pick<Character, "spellcasting" | "resourcesUsed"> {
  return { spellcasting: shortRestSpells(character.spellcasting), resourcesUsed: shortRestResources(character) };
}