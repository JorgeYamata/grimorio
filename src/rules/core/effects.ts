import type { Ability, AbilityBonus, FeatInstance } from "../../models/character";
import type { ClassDefinition } from "../../content/srd/classes";

export interface EffectTotals {
  ac: number;
  initiative: number;
  speed: number;
}

// Suma los efectos automáticos de las dotes y rasgos del personaje.
export function effectTotals(
  feats: Pick<FeatInstance, "effects">[],
  proficiencyBonus: number,
  armored: boolean,
): EffectTotals {
  const totals: EffectTotals = { ac: 0, initiative: 0, speed: 0 };
  for (const feat of feats) {
    for (const effect of feat.effects) {
      if (effect.target === "hp" || effect.target === "hpPerLevel") continue; // los PG van aparte (hitPointBonus.ts)
      if (effect.condition === "armored" && !armored) continue;
      totals[effect.target] += effect.value + (effect.addProficiency ? proficiencyBonus : 0);
    }
  }
  return totals;
}

// Puntuación final de cada característica = base + todos sus aumentos.
export function effectiveScores(
  base: Record<Ability, number>,
  bonuses: Pick<AbilityBonus, "ability" | "value">[],
): Record<Ability, number> {
  const result = { ...base };
  for (const bonus of bonuses) result[bonus.ability] += bonus.value;
  return result;
}

// Defensa sin armadura (bárbaro: CON; monje: SAB): sin armadura puesta, la CA suma
// el modificador de esa característica. El monje además no puede usar escudo.
// Devuelve lo que se suma a la CA normal (10 + DES); nunca es negativo porque
// el jugador siempre puede usar la forma normal de calcular la CA.
export function unarmoredDefenseBonus(
  features: ClassDefinition["unarmoredDefense"][],
  modifiers: Record<Ability, number>,
  armored: boolean,
  shieldEquipped: boolean,
): number {
  if (armored) return 0;
  let best = 0;
  for (const feature of features) {
    if (!feature) continue;
    if (shieldEquipped && !feature.allowsShield) continue;
    best = Math.max(best, modifiers[feature.ability]);
  }
  return best;
}

// Requisito de multiclase: 13 o más en la característica principal de la clase.
export function multiclassRequirement(
  definition: Pick<ClassDefinition, "primaryAbilities">,
  scores: Record<Ability, number>,
): { ok: boolean; missing: Ability[] } {
  const { mode, abilities } = definition.primaryAbilities;
  const below = abilities.filter((ability) => scores[ability] < 13);
  const ok = mode === "any" ? below.length < abilities.length : below.length === 0;
  return { ok, missing: ok ? [] : below };
}
