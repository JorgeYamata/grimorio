import type { RollMode, RollResult } from "../rules/dice";
import type { Ability } from "./character";
import type { EnemyHit } from "./initiative";
import type { PlayerSave } from "./saves";
import type { ShownRoll } from "./tableRoll";

// Registro de combate del DM: tiradas de la mesa, golpes de los jugadores a las criaturas y
// salvaciones que pidió, todo junto y del más nuevo al más viejo.

export type CombatLogKind = "roll" | "hit" | "save";
export type CombatLogTone = "critical" | "fumble" | "down" | "passed" | "failed" | null;

export interface CombatLogEntry {
  id: string;
  at: string;
  kind: CombatLogKind;
  who: string;
  text: string; // "Ataque con espada larga", "le hizo 8 a Goblin 2"
  detail: string; // "PG 7 → 0", "CD 15 · recibió 10 de daño"
  total: number | null;
  roll: RollResult | null; // para el desglose por dado
  mode: RollMode;
  secret: boolean;
  tone: CombatLogTone;
}

const ABILITY_NAMES: Record<Ability, string> = {
  str: "Fuerza",
  dex: "Destreza",
  con: "Constitución",
  int: "Inteligencia",
  wis: "Sabiduría",
  cha: "Carisma",
};

export interface CombatLogInput {
  rolls: ShownRoll[];
  hits: EnemyHit[];
  saves: PlayerSave[];
  nameOf: (userId: string) => string;
  since?: number; // ms: lo anterior se limpió
  limit?: number;
}

export function buildCombatLog({
  rolls,
  hits,
  saves,
  nameOf,
  since = 0,
  limit = 40,
}: CombatLogInput): CombatLogEntry[] {
  const entries: CombatLogEntry[] = [];

  for (const roll of rolls) {
    const natural = roll.result.natural;
    entries.push({
      id: `roll:${roll.id}`,
      at: roll.at,
      kind: "roll",
      who: roll.who,
      text: roll.label || roll.formula,
      detail: "",
      total: roll.result.total,
      roll: roll.result,
      mode: roll.mode,
      secret: roll.secret,
      tone: natural === 20 ? "critical" : natural === 1 ? "fumble" : null,
    });
  }

  for (const hit of hits) {
    const down = hit.hp_after === 0;
    entries.push({
      id: `hit:${hit.id}`,
      at: hit.created_at,
      kind: "hit",
      who: hit.attacker_name,
      text: `le hizo ${hit.amount} a ${hit.entry_name}${hit.label ? ` (${hit.label})` : ""}`,
      detail:
        hit.hp_before !== null && hit.hp_after !== null
          ? `PG ${hit.hp_before} → ${hit.hp_after}${down ? " · ¡Derrotado!" : ""}`
          : "",
      total: hit.amount,
      roll: null,
      mode: "normal",
      secret: false,
      tone: down ? "down" : null,
    });
  }

  for (const save of saves) {
    if (save.status !== "rolled" || save.total === null) continue;
    const parts = [`CD ${save.dc}`, save.passed ? "la superó" : "la falló"];
    if (save.damage_taken !== null && save.damage_taken > 0) parts.push(`recibió ${save.damage_taken} de daño`);
    entries.push({
      id: `save:${save.id}`,
      at: save.rolled_at ?? save.created_at,
      kind: "save",
      who: nameOf(save.target_user),
      text: `Salvación de ${ABILITY_NAMES[save.ability]}${save.label ? ` contra ${save.label}` : ""}`,
      detail: parts.join(" · "),
      total: save.total,
      roll: null,
      mode: "normal",
      secret: false,
      tone: save.passed ? "passed" : "failed",
    });
  }

  return entries
    .filter((entry) => Date.parse(entry.at) > since)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
}

// Cada dado de la tirada, para dibujarlos uno por uno.
export interface DieView {
  sides: number;
  value: number;
  kept: boolean; // con ventaja o desventaja, el que no cuenta queda tachado
  negative: boolean;
  extreme: "max" | "min" | null;
}

export function diceOf(result: RollResult): DieView[] {
  return result.terms.flatMap((term) => {
    const remaining = [...term.kept];
    return term.rolls.map((value) => {
      const index = remaining.indexOf(value);
      const kept = index !== -1;
      if (kept) remaining.splice(index, 1);
      return {
        sides: term.sides,
        value,
        kept,
        negative: term.sign < 0,
        extreme: value === term.sides ? "max" : value === 1 ? "min" : null,
      };
    });
  });
}
