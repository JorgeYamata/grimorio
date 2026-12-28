import type { Ability, Character, DamageType, InventoryItem, ItemEffect } from "../../models/character";
import { effectiveScores } from "./effects";

// Objetos mágicos con efectos calculables: fijan características, suman a CA, salvaciones o conjuros,
// dan ventaja o resistencias. Un objeto funciona si está equipado, o sintonizado cuando lo necesita.

export const MAX_ATTUNED = 3;

export function isItemActive(item: InventoryItem): boolean {
  if (item.quantity <= 0 || (item.effects ?? []).length === 0) return false;
  return item.requiresAttunement ? item.attuned : item.equipped;
}

export function attunedCount(inventory: InventoryItem[]): number {
  return inventory.filter((item) => item.attuned && item.quantity > 0).length;
}

export interface ItemSourcedEffect {
  source: string; // nombre del objeto
  itemId: string;
  effect: ItemEffect;
}

export function activeItemEffects(inventory: InventoryItem[] = []): ItemSourcedEffect[] {
  return inventory
    .filter(isItemActive)
    .flatMap((item) => item.effects.map((effect) => ({ source: item.name, itemId: item.id, effect })));
}

type BonusTarget = Extract<ItemEffect, { kind: "bonus" }>["target"];

export interface ItemModifiers {
  scores: { ability: Ability; score: number; source: string }[]; // características fijadas
  bonus: Record<BonusTarget, number>;
  resistances: { damageType: DamageType; source: string }[];
}

// Suma los efectos activos. unarmored: sin armadura ni escudo (Brazales de defensa).
export function itemModifiers(inventory: InventoryItem[] = [], unarmored = false): ItemModifiers {
  const result: ItemModifiers = {
    scores: [],
    bonus: { ac: 0, attack: 0, damage: 0, save: 0, initiative: 0, speed: 0, spellAttack: 0, spellDc: 0 },
    resistances: [],
  };
  for (const { effect, source } of activeItemEffects(inventory)) {
    if (effect.kind === "setScore") result.scores.push({ ability: effect.ability, score: effect.score, source });
    if (effect.kind === "bonus" && (effect.condition === "always" || unarmored))
      result.bonus[effect.target] += effect.value;
    if (effect.kind === "resistance") result.resistances.push({ damageType: effect.damageType, source });
  }
  return result;
}

// Puntuaciones finales: base + aumentos, y luego los objetos que fijan una característica (si es mayor).
export function finalScores(
  character: Pick<Character, "abilityScores" | "abilityBonuses"> & { inventory?: InventoryItem[] },
): Record<Ability, number> {
  const scores = effectiveScores(character.abilityScores, character.abilityBonuses);
  for (const { ability, score } of itemModifiers(character.inventory).scores) {
    scores[ability] = Math.max(scores[ability], score);
  }
  return scores;
}

// ¿Qué objeto le fija esa característica? (para mostrarlo en la hoja)
export function scoreSource(
  character: Pick<Character, "abilityScores" | "abilityBonuses" | "inventory">,
  ability: Ability,
): string | null {
  const base = effectiveScores(character.abilityScores, character.abilityBonuses)[ability];
  const best = itemModifiers(character.inventory)
    .scores.filter((entry) => entry.ability === ability && entry.score > base)
    .sort((a, b) => b.score - a.score)[0];
  return best?.source ?? null;
}
