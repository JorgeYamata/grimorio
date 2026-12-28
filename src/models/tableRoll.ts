import { z } from "zod";
import type { RollMode, RollResult } from "../rules/dice";

// Una tirada hecha en una mesa (tabla table_rolls, ver supabase/tiradas.sql).

const termResultSchema = z.object({
  sides: z.number().int(),
  sign: z.union([z.literal(1), z.literal(-1)]),
  rolls: z.array(z.number().int()),
  kept: z.array(z.number().int()),
});

export const rollResultSchema = z.object({
  terms: z.array(termResultSchema),
  modifier: z.number().int(),
  total: z.number().int(),
  natural: z.number().int().nullable(),
});

export const tableRollSchema = z.object({
  id: z.string(),
  table_id: z.string(),
  user_id: z.string(),
  roller_name: z.string(),
  character_name: z.string(),
  label: z.string(),
  formula: z.string(),
  mode: z.enum(["normal", "advantage", "disadvantage"]),
  result: rollResultSchema,
  total: z.number().int(),
  secret: z.boolean(),
  created_at: z.string(),
});
export type TableRoll = z.infer<typeof tableRollSchema>;

// Una tirada como la muestra la app, venga de la mesa o sea local.
export interface ShownRoll {
  id: string;
  who: string; // "Ana · Lyra" o "Tú"
  label: string;
  formula: string;
  mode: RollMode;
  result: RollResult;
  secret: boolean;
  tableId: string | null; // null = tirada local, solo la ves tú
  tableName: string | null;
  at: string;
  mine: boolean;
  critOn?: number; // si es un ataque con crítico ampliado (Campeón): 19 o 18
}

export function tableRollToShown(roll: TableRoll, myUserId: string | null, tableName: string | null): ShownRoll {
  return {
    id: roll.id,
    who: roll.character_name ? `${roll.roller_name} · ${roll.character_name}` : roll.roller_name,
    label: roll.label,
    formula: roll.formula,
    mode: roll.mode,
    result: roll.result,
    secret: roll.secret,
    tableId: roll.table_id,
    tableName,
    at: roll.created_at,
    mine: roll.user_id === myUserId,
  };
}

export const rollModeLabels: Record<RollMode, string> = {
  normal: "Normal",
  advantage: "Ventaja",
  disadvantage: "Desventaja",
};
