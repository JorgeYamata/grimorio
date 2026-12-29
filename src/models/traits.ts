import type { FeatDefinition } from "../content/srd/feats";
import type { Ability, AbilityBonus, FeatInstance } from "./character";

// ----- Dotes del personaje -----

// Copia una dote del catálogo al personaje, indicando de dónde la obtuvo.
export function featFromDefinition(
  definition: FeatDefinition,
  source: string,
  id: string = crypto.randomUUID(),
): FeatInstance {
  return {
    id,
    featId: definition.id,
    name: definition.name,
    category: definition.category,
    source,
    description: definition.description,
    effects: definition.effects.map((effect) => ({ ...effect })),
    sheetEffects: (definition.sheetEffects ?? []).map((effect) => ({ ...effect })),
  };
}

export function addFeat(feats: FeatInstance[], feat: FeatInstance): FeatInstance[] {
  return [...feats, feat];
}

export function removeFeat(feats: FeatInstance[], id: string): FeatInstance[] {
  return feats.filter((feat) => feat.id !== id);
}

export function updateFeat(feats: FeatInstance[], id: string, changes: Partial<Omit<FeatInstance, "id">>): FeatInstance[] {
  return feats.map((feat) => (feat.id === id ? { ...feat, ...changes } : feat));
}

// ----- Aumentos de característica -----

export function addAbilityBonus(
  bonuses: AbilityBonus[],
  ability: Ability,
  value: number,
  source: string,
  id: string = crypto.randomUUID(),
): AbilityBonus[] {
  return [...bonuses, { id, ability, value, source }];
}

export function removeAbilityBonus(bonuses: AbilityBonus[], id: string): AbilityBonus[] {
  return bonuses.filter((bonus) => bonus.id !== id);
}

// Reemplaza todos los aumentos que vienen de una misma fuente (p. ej. al cambiar de raza o trasfondo),
// sin tocar los demás.
export function replaceBonusesFromSource(
  bonuses: AbilityBonus[],
  source: string,
  replacements: { ability: Ability; value: number }[],
  newId: () => string = () => crypto.randomUUID(),
): AbilityBonus[] {
  const others = bonuses.filter((bonus) => bonus.source !== source);
  return [...others, ...replacements.map((entry) => ({ id: newId(), ability: entry.ability, value: entry.value, source }))];
}
