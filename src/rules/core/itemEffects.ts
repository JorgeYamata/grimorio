import type { Ability, Character, DamageType, FeatInstance, InventoryItem, ItemEffect } from "../../models/character";
import { effectiveScores } from "./effects";
import { capstoneIncreases } from "./classTraits";

// Objetos mágicos y dotes con efectos calculables: fijan características, suman a CA, salvaciones o conjuros,
// dan ventaja, resistencias o daño con armas. Un objeto funciona si está equipado, o sintonizado cuando lo
// necesita; los efectos avanzados de una dote (feat.sheetEffects) funcionan siempre.

// De dónde salen los efectos: el inventario y las dotes del personaje.
export interface SheetEffectSource {
  inventory?: InventoryItem[];
  feats?: Pick<FeatInstance, "id" | "name" | "sheetEffects">[];
}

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

export function activeItemEffects(source: SheetEffectSource): ItemSourcedEffect[] {
  const items = (source.inventory ?? [])
    .filter(isItemActive)
    .flatMap((item) => item.effects.map((effect) => ({ source: item.name, itemId: item.id, effect })));
  const feats = (source.feats ?? []).flatMap((feat) =>
    (feat.sheetEffects ?? []).map((effect) => ({ source: feat.name, itemId: `feat:${feat.id}`, effect })),
  );
  return [...items, ...feats];
}

type BonusTarget = Extract<ItemEffect, { kind: "bonus" }>["target"];

export interface ItemModifiers {
  scores: { ability: Ability; score: number; source: string }[]; // características fijadas
  bonus: Record<BonusTarget, number>;
  resistances: { damageType: DamageType; source: string }[];
}

// Suma los efectos activos. unarmored: sin armadura ni escudo (Brazales de defensa).
export function itemModifiers(source: SheetEffectSource, unarmored = false): ItemModifiers {
  const result: ItemModifiers = {
    scores: [],
    bonus: { ac: 0, attack: 0, damage: 0, save: 0, check: 0, initiative: 0, speed: 0, spellAttack: 0, spellDc: 0 },
    resistances: [],
  };
  for (const { effect, source: name } of activeItemEffects(source)) {
    if (effect.kind === "setScore") result.scores.push({ ability: effect.ability, score: effect.score, source: name });
    if (effect.kind === "bonus" && (effect.condition === "always" || unarmored))
      result.bonus[effect.target] += effect.value;
    if (effect.kind === "resistance") result.resistances.push({ damageType: effect.damageType, source: name });
  }
  return result;
}

// Puntuaciones finales: base + aumentos, y luego los objetos que fijan una característica (si es mayor).
export function finalScores(
  character: Pick<Character, "abilityScores" | "abilityBonuses"> &
    SheetEffectSource &
    Partial<Pick<Character, "classes" | "edition">>,
): Record<Ability, number> {
  const scores = effectiveScores(character.abilityScores, character.abilityBonuses);
  // Aumentos de nivel 20 de la clase (Campeón primigenio, Cuerpo y mente), con su máximo.
  if (character.classes && character.edition) {
    for (const { ability, amount, max } of capstoneIncreases({
      classes: character.classes,
      edition: character.edition,
    }))
      scores[ability] = Math.max(scores[ability], Math.min(max, scores[ability] + amount));
  }
  for (const { ability, score } of itemModifiers(character).scores) {
    scores[ability] = Math.max(scores[ability], score);
  }
  return scores;
}

// ¿Qué objeto le fija esa característica? (para mostrarlo en la hoja)
export function scoreSource(
  character: Pick<Character, "abilityScores" | "abilityBonuses" | "inventory" | "feats">,
  ability: Ability,
): string | null {
  const base = effectiveScores(character.abilityScores, character.abilityBonuses)[ability];
  const best = itemModifiers(character)
    .scores.filter((entry) => entry.ability === ability && entry.score > base)
    .sort((a, b) => b.score - a.score)[0];
  return best?.source ?? null;
}

export interface WeaponShapeForEffects {
  ranged: boolean;
  heavy: boolean;
}

const weaponMatches = (weapons: "all" | "melee" | "ranged" | "heavy", shape: WeaponShapeForEffects) =>
  weapons === "all" ||
  (weapons === "melee" && !shape.ranged) ||
  (weapons === "ranged" && shape.ranged) ||
  (weapons === "heavy" && shape.heavy);

export interface WeaponEffects {
  damage: number; // daño fijo que se suma a la fórmula
  damageNotes: string[];
  power: { attack: number; damage: number; sources: string[] } | null; // ataque poderoso (casilla por arma)
  extras: { label: string; dice: string; note: string }[];
}

// Efectos de dotes y objetos que cuentan para un arma.
export function weaponEffects(
  source: SheetEffectSource,
  shape: WeaponShapeForEffects,
  proficiencyBonus: number,
): WeaponEffects {
  const result: WeaponEffects = { damage: 0, damageNotes: [], power: null, extras: [] };
  for (const { effect, source: name } of activeItemEffects(source)) {
    if (effect.kind === "weaponDamage" && weaponMatches(effect.weapons, shape)) {
      const value = effect.value + (effect.addProficiency ? proficiencyBonus : 0);
      result.damage += value;
      result.damageNotes.push(`${name} ${value >= 0 ? "+" : ""}${value}`);
    }
    if (effect.kind === "powerAttack" && weaponMatches(effect.weapons, shape)) {
      const power = result.power ?? { attack: 0, damage: 0, sources: [] };
      result.power = {
        attack: power.attack + effect.attack,
        damage: power.damage + effect.damage,
        sources: [...power.sources, name],
      };
    }
    if (effect.kind === "weaponExtra" && weaponMatches(effect.weapons, shape)) {
      result.extras.push({ label: effect.label, dice: effect.dice, note: effect.note || name });
    }
  }
  return result;
}
