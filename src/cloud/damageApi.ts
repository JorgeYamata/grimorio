import { z } from "zod";
import { supabase } from "./supabaseClient";

// Daño que el DM manda a un jugador (tabla table_damage, ver supabase/danio.sql).

export const damageSchema = z.object({
  id: z.string(),
  table_id: z.string(),
  target_user: z.string(),
  character_id: z.string().nullable(),
  source: z.string(),
  label: z.string(),
  amount: z.number().int(),
  damage_type: z.string().nullable(),
  // kind existe tras correr supabase/hechizos-combate.sql; los estados, tras supabase/estados-y-xp.sql
  kind: z.enum(["damage", "healing", "condition_add", "condition_remove"]).default("damage"),
  condition: z.string().nullable().default(null),
  created_at: z.string(),
  applied_at: z.string().nullable(),
});
export type PendingDamage = z.infer<typeof damageSchema>;

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

export interface DamageToSend {
  tableId: string;
  targetUser: string;
  characterId: string | null;
  source: string;
  label: string;
  amount: number;
  damageType: string | null;
}

// Solo el DM.
export async function sendDamage(damage: DamageToSend) {
  const { error } = await client()
    .from("table_damage")
    .insert({
      table_id: damage.tableId,
      target_user: damage.targetUser,
      character_id: damage.characterId,
      source: damage.source.slice(0, 60),
      label: damage.label.slice(0, 80),
      amount: Math.max(1, Math.min(999, Math.round(damage.amount))),
      damage_type: damage.damageType?.slice(0, 30) ?? null,
    });
  if (error) {
    const sqlMissing = /table_damage/.test(error.message) ? " (falta correr supabase/danio.sql)" : "";
    throw new Error(`No se pudo mandar el daño: ${error.message}${sqlMissing}`);
  }
}

export async function listPendingDamage(userId: string): Promise<PendingDamage[]> {
  const { data, error } = await client()
    .from("table_damage")
    .select("*")
    .eq("target_user", userId)
    .is("applied_at", null)
    .order("created_at");
  if (error) throw new Error(error.message);
  return damageSchema.array().parse(data);
}

// Lo marca como aplicado solo si nadie lo hizo antes (por si el jugador tiene la app abierta en dos aparatos).
export async function claimDamage(id: string): Promise<boolean> {
  const { data, error } = await client()
    .from("table_damage")
    .update({ applied_at: new Date().toISOString() })
    .eq("id", id)
    .is("applied_at", null)
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

export interface ConditionToSend {
  tableId: string;
  targetUser: string;
  characterId: string | null;
  source: string;
  condition: string;
  add: boolean;
}

// Solo el DM: pone o quita un estado en la hoja de un jugador (su app lo aplica).
export async function sendCondition(change: ConditionToSend) {
  const { error } = await client()
    .from("table_damage")
    .insert({
      table_id: change.tableId,
      target_user: change.targetUser,
      character_id: change.characterId,
      source: change.source.slice(0, 60),
      label: "",
      amount: 0,
      kind: change.add ? "condition_add" : "condition_remove",
      condition: change.condition,
    });
  if (error) {
    const sqlMissing = /condition|kind_check|amount_check/.test(error.message)
      ? " (falta correr supabase/estados-y-xp.sql)"
      : "";
    throw new Error(`No se pudo cambiar el estado: ${error.message}${sqlMissing}`);
  }
}
