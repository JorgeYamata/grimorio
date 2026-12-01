import type { Character, CharacterClass, Edition, HitDie } from "../../models/character";

type Combat = Character["combat"];
export type DieKey = "d6" | "d8" | "d10" | "d12";
export type HitDiceCount = Record<DieKey, number>;

export const DIE_KEYS: DieKey[] = ["d12", "d10", "d8", "d6"]; // de mayor a menor

export function dieKey(hitDie: HitDie): DieKey {
  return `d${hitDie}` as DieKey;
}

export function emptyHitDice(): HitDiceCount {
  return { d6: 0, d8: 0, d10: 0, d12: 0 };
}

// Dados de golpe totales: uno por cada nivel de cada clase, del tamaño de esa clase.
export function hitDiceTotals(classes: Pick<CharacterClass, "hitDie" | "level">[]): HitDiceCount {
  const totals = emptyHitDice();
  for (const characterClass of classes) {
    totals[dieKey(characterClass.hitDie)] += characterClass.level;
  }
  return totals;
}

export function remainingHitDice(totals: HitDiceCount, used: HitDiceCount): HitDiceCount {
  const remaining = emptyHitDice();
  for (const key of DIE_KEYS) remaining[key] = Math.max(0, totals[key] - used[key]);
  return remaining;
}

// Promedio de un dado redondeado hacia arriba, como lo usa el manual al subir de nivel: d8 → 5.
export function averageHitDieRoll(hitDie: HitDie): number {
  return hitDie / 2 + 1;
}

// Gastar un dado de golpe (descanso corto): recuperas lo que saques + tu modificador de Constitución.
export function spendHitDie(
  combat: Combat,
  die: DieKey,
  roll: number,
  conModifier: number,
  totals: HitDiceCount,
): Combat {
  if (combat.hitDiceUsed[die] >= totals[die]) {
    throw new Error(`No te quedan dados de golpe ${die}.`);
  }
  const healing = Math.max(0, roll + conModifier);
  return {
    ...combat,
    hpCurrent: Math.min(combat.hpMax, combat.hpCurrent + healing),
    hitDiceUsed: { ...combat.hitDiceUsed, [die]: combat.hitDiceUsed[die] + 1 },
  };
}

// Descanso largo.
// 2024: recuperas todos los dados de golpe gastados.
// 2014: recuperas hasta la mitad de tu total (mínimo 1). Se devuelven primero los dados más grandes.
export function recoverHitDice(used: HitDiceCount, totals: HitDiceCount, edition: Edition): HitDiceCount {
  if (edition === "2024") return emptyHitDice();

  const totalDice = DIE_KEYS.reduce((sum, key) => sum + totals[key], 0);
  let budget = Math.max(1, Math.floor(totalDice / 2));
  const next = { ...used };

  for (const key of DIE_KEYS) {
    const recovered = Math.min(next[key], budget);
    next[key] -= recovered;
    budget -= recovered;
  }
  return next;
}
