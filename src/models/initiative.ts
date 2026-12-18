import { z } from "zod";

// Orden de iniciativa de una mesa (tabla table_initiative, ver supabase/iniciativa.sql).

export const initiativeEntrySchema = z.object({
  id: z.string(),
  table_id: z.string(),
  user_id: z.string().nullable(), // null = enemigo del DM
  name: z.string(),
  initiative: z.number().int(),
  bonus: z.number().int(),
  monster_id: z.string().nullable().default(null), // existe tras correr supabase/iniciativa-3.sql
  conditions: z.array(z.string()).default([]), // existe tras correr supabase/estados-y-xp.sql
  created_at: z.string(),
});
export type InitiativeEntry = z.infer<typeof initiativeEntrySchema>;

// De mayor a menor; en empate gana el bonificador más alto, y luego quien tiró primero.
export function sortInitiative(entries: InitiativeEntry[]): InitiativeEntry[] {
  return [...entries].sort(
    (a, b) => b.initiative - a.initiative || b.bonus - a.bonus || a.created_at.localeCompare(b.created_at),
  );
}

export interface TurnState {
  turn: string | null;
  round: number;
}

// Pasa al siguiente en el orden. Al terminar la vuelta empieza una ronda nueva.
export function nextTurn(sorted: InitiativeEntry[], current: string | null, round: number): TurnState {
  if (sorted.length === 0) return { turn: null, round };
  const index = sorted.findIndex((entry) => entry.id === current);
  if (index === -1) return { turn: sorted[0].id, round: Math.max(round, 1) };
  if (index === sorted.length - 1) return { turn: sorted[0].id, round: round + 1 };
  return { turn: sorted[index + 1].id, round };
}

// Regresa al anterior (por si el DM avanzó de más).
export function previousTurn(sorted: InitiativeEntry[], current: string | null, round: number): TurnState {
  if (sorted.length === 0) return { turn: null, round };
  const index = sorted.findIndex((entry) => entry.id === current);
  if (index === -1) return { turn: sorted[0].id, round: Math.max(round, 1) };
  if (index === 0) {
    return round > 1 ? { turn: sorted[sorted.length - 1].id, round: round - 1 } : { turn: sorted[0].id, round };
  }
  return { turn: sorted[index - 1].id, round };
}

export function formatBonus(bonus: number): string {
  return bonus >= 0 ? `+${bonus}` : `${bonus}`;
}

// PG de un enemigo (solo los ve el DM; tabla table_initiative_hp).
export interface EnemyHp {
  current: number;
  max: number;
}

// Aplica daño (positivo) o curación (negativa) sin salirse de 0..máximo.
export function applyHpChange(hp: EnemyHp, amount: number): EnemyHp {
  return { ...hp, current: Math.max(0, Math.min(hp.max, hp.current - amount)) };
}

// Golpe de un jugador a una criatura del DM (tabla table_enemy_hits; solo la lee el DM).
export const enemyHitSchema = z.object({
  id: z.string(),
  table_id: z.string(),
  entry_id: z.string(),
  entry_name: z.string(),
  attacker_user: z.string(),
  attacker_name: z.string(),
  amount: z.number().int(),
  label: z.string(),
  hp_before: z.number().int().nullable(),
  hp_after: z.number().int().nullable(),
  created_at: z.string(),
});
export type EnemyHit = z.infer<typeof enemyHitSchema>;

// Las criaturas del DM que un jugador puede atacar (en el orden de iniciativa).
export function enemyEntries(sorted: InitiativeEntry[]): InitiativeEntry[] {
  return sorted.filter((entry) => entry.user_id === null);
}

// ---------- XP al terminar el combate ----------

// Partes iguales para cada jugador (lo que sobra se pierde, como en el libro).
export function splitXp(total: number, players: number): number {
  return players > 0 ? Math.floor(total / players) : 0;
}

// "Dragón rojo adulto, Goblin ×2" para la nota de la recompensa.
export function defeatedSummary(names: string[]): string {
  const counts = new Map<string, number>();
  // "Goblin 2" y "Goblin 3" cuentan como el mismo tipo de criatura.
  for (const name of names) {
    const base = name.replace(/\s+\d+$/, "");
    counts.set(base, (counts.get(base) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).join(", ");
}
