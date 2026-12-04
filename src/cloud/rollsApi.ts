import { tableRollSchema, type TableRoll } from "../models/tableRoll";
import { parseFormula, type RollMode } from "../rules/dice";
import { supabase } from "./supabaseClient";

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

export interface TableRollRequest {
  tableId: string;
  formula: string;
  mode: RollMode;
  label: string;
  characterName: string;
  secret: boolean;
}

// Tira en el servidor: el resultado lo decide Supabase y todos los de la mesa lo ven al instante.
export async function rollForTable(request: TableRollRequest): Promise<TableRoll> {
  const parsed = parseFormula(request.formula); // valida antes de enviar (mensajes claros en español)
  const { data, error } = await client().rpc("roll_for_table", {
    p_table: request.tableId,
    p_formula: request.formula.replace(/\s+/g, ""),
    p_terms: parsed.terms,
    p_modifier: parsed.modifier,
    p_mode: request.mode,
    p_label: request.label,
    p_character_name: request.characterName,
    p_secret: request.secret,
  });
  if (error) throw new Error(error.message);
  return tableRollSchema.parse(data);
}

export async function listTableRolls(tableId: string, limit = 30): Promise<TableRoll[]> {
  const { data, error } = await client()
    .from("table_rolls")
    .select("*")
    .eq("table_id", tableId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`No se pudieron cargar las tiradas: ${error.message}`);
  return tableRollSchema.array().parse(data);
}

export async function clearTableRolls(tableId: string): Promise<void> {
  const { error } = await client().from("table_rolls").delete().eq("table_id", tableId);
  if (error) throw new Error(`No se pudo limpiar el historial: ${error.message}`);
}
