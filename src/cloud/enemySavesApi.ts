import { z } from "zod";
import type { Ability } from "../models/character";
import { supabase } from "./supabaseClient";

// Salvaciones automáticas de las criaturas del DM (requiere supabase/combate-2.sql).
// El servidor tira los dados, baja el daño, pone los estados y deja la tirada en la mesa.

export interface EnemySaveTarget {
  entryId: string;
  bonus: number; // su bonificador de salvación (del bestiario)
}

export interface EnemySaveRequest {
  targets: EnemySaveTarget[];
  ability: Ability;
  dc: number;
  label: string;
  conditions: string[]; // estados si falla
  amount: number | null; // daño si falla (null = sin daño)
  halfOnSave: boolean;
  attacker: string;
  // Cuándo se quitan solos los estados (supabase/combate-3.sql): entrada de quien los pone.
  until?: { source: string; at: "start" | "end"; rounds: number } | null;
}

const resultSchema = z.object({
  entry_id: z.string(),
  name: z.string(),
  total: z.number(),
  passed: z.boolean(),
  damage: z.number().nullable(),
});
export type EnemySaveResult = z.infer<typeof resultSchema>;

export async function rollEnemySaves(request: EnemySaveRequest): Promise<EnemySaveResult[]> {
  if (!supabase) throw new Error("La nube no está configurada.");
  const { data, error } = await supabase.rpc("player_enemy_saves", {
    p_targets: request.targets.map((target) => ({ entry_id: target.entryId, bonus: target.bonus })),
    p_ability: request.ability,
    p_dc: request.dc,
    p_label: request.label.slice(0, 60),
    p_conditions: request.conditions,
    p_amount: request.amount && request.amount > 0 ? Math.min(999, request.amount) : null,
    p_half_on_save: request.halfOnSave,
    p_attacker: request.attacker.slice(0, 60),
    ...(request.until ? { p_until: request.until } : {}),
  });
  if (error) {
    if (/player_enemy_saves|schema cache|function/i.test(error.message)) {
      throw new Error(
        request.until
          ? "Falta correr supabase/combate-3.sql en Supabase (los estados que se quitan solos)."
          : "Falta correr supabase/combate-2.sql en Supabase para las salvaciones automáticas.",
      );
    }
    throw new Error(
      /[áéíóúñ]/i.test(error.message) ? error.message : `No se pudo tirar la salvación: ${error.message}`,
    );
  }
  return resultSchema.array().parse(data ?? []);
}
