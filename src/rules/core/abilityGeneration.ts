import type { Ability } from "../../models/character";
import { cryptoDie } from "../dice";
import { ABILITIES } from "./skills";

// Formas de generar las 6 características al crear un personaje (reglas 2014 y 2024).

export type GenerationMethod = "roll" | "pointBuy" | "standard" | "manual";

export type AbilityScores = Record<Ability, number>;

// ---------- 4d6, se quita el menor ----------

export interface AbilityRoll {
  rolls: number[]; // los 4 dados
  dropped: number; // posición del dado que se quita (el menor)
  total: number; // suma de los 3 mayores
}

// A partir de 4 dados ya tirados (en la app o en el servidor de la mesa).
export function scoreFromRolls(rolls: number[]): AbilityRoll {
  if (rolls.length !== 4) throw new Error("Se necesitan 4 dados.");
  const lowest = Math.min(...rolls);
  const dropped = rolls.indexOf(lowest);
  const total = rolls.reduce((sum, value) => sum + value, 0) - lowest;
  return { rolls, dropped, total };
}

export function rollAbilityScore(die = cryptoDie): AbilityRoll {
  return scoreFromRolls([die(6), die(6), die(6), die(6)]);
}

export function rollAbilitySet(die = cryptoDie): AbilityRoll[] {
  return Array.from({ length: 6 }, () => rollAbilityScore(die));
}

// ---------- Conjunto estándar ----------

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];

// ---------- Compra de puntos (27 puntos, de 8 a 15) ----------

export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_MIN = 8;
export const POINT_BUY_MAX = 15;
const POINT_BUY_COSTS: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };

export function pointBuyStart(): AbilityScores {
  return Object.fromEntries(ABILITIES.map((ability) => [ability, POINT_BUY_MIN])) as AbilityScores;
}

export function pointBuyCost(scores: AbilityScores): number {
  return ABILITIES.reduce((sum, ability) => {
    const cost = POINT_BUY_COSTS[scores[ability]];
    if (cost === undefined) throw new Error(`En compra de puntos cada característica va de ${POINT_BUY_MIN} a ${POINT_BUY_MAX}.`);
    return sum + cost;
  }, 0);
}

// ¿Se puede subir o bajar esta característica un punto sin pasarse?
export function canAdjustPointBuy(scores: AbilityScores, ability: Ability, delta: 1 | -1): boolean {
  const next = scores[ability] + delta;
  if (next < POINT_BUY_MIN || next > POINT_BUY_MAX) return false;
  return pointBuyCost({ ...scores, [ability]: next }) <= POINT_BUY_BUDGET;
}

// ---------- Asignar una lista de valores a las características ----------

// assignment: para cada característica, la posición del valor elegido en la lista (o null si falta).
export type Assignment = Record<Ability, number | null>;

export function emptyAssignment(): Assignment {
  return Object.fromEntries(ABILITIES.map((ability) => [ability, null])) as Assignment;
}

// Asignación sugerida: el valor más alto a la primera característica de la lista "priority", etc.
export function suggestAssignment(values: number[], priority: Ability[]): Assignment {
  const order = [...priority, ...ABILITIES.filter((ability) => !priority.includes(ability))];
  const byValue = values.map((value, index) => ({ value, index })).sort((a, b) => b.value - a.value);
  const assignment = emptyAssignment();
  order.forEach((ability, position) => {
    assignment[ability] = byValue[position]?.index ?? null;
  });
  return assignment;
}

// Cambia una característica a otro valor; si ese valor ya lo usaba otra, se intercambian.
export function assignValue(assignment: Assignment, ability: Ability, index: number | null): Assignment {
  const next = { ...assignment };
  const previousOwner = ABILITIES.find((other) => other !== ability && next[other] === index && index !== null);
  if (previousOwner) next[previousOwner] = assignment[ability];
  next[ability] = index;
  return next;
}

export function assignmentComplete(assignment: Assignment): boolean {
  const used = ABILITIES.map((ability) => assignment[ability]);
  return used.every((index) => index !== null) && new Set(used).size === ABILITIES.length;
}

export function applyAssignment(values: number[], assignment: Assignment): AbilityScores {
  if (!assignmentComplete(assignment)) throw new Error("Asigna un valor distinto a cada característica.");
  return Object.fromEntries(ABILITIES.map((ability) => [ability, values[assignment[ability]!]])) as AbilityScores;
}
