import { awardColumns, awardSchema, type Award, type AwardInput } from "../models/awards";
import { supabase } from "./supabaseClient";

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

export interface AwardRecipient {
  userId: string;
  characterId: string;
}

// El DM da la misma recompensa a uno o varios jugadores (una fila por jugador).
export async function giveAward(tableId: string, recipients: AwardRecipient[], input: AwardInput): Promise<void> {
  if (recipients.length === 0) throw new Error("Elige a quién darle la recompensa.");
  const columns = awardColumns(input);
  const rows = recipients.map((recipient) => ({
    table_id: tableId,
    user_id: recipient.userId,
    character_id: recipient.characterId,
    ...columns,
  }));
  const { error } = await client().from("table_awards").insert(rows);
  if (error) throw new Error(`No se pudo dar la recompensa: ${error.message}`);
}

// Historial de la mesa (el DM ve todas; un jugador, solo las suyas).
export async function listTableAwards(tableId: string): Promise<Award[]> {
  const { data, error } = await client()
    .from("table_awards")
    .select("*")
    .eq("table_id", tableId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`No se pudo cargar el historial: ${error.message}`);
  return awardSchema.array().parse(data);
}

// Deshacer: solo mientras el jugador no la haya recibido (las reglas del servidor lo exigen).
export async function undoAward(awardId: string): Promise<boolean> {
  const { data, error } = await client().from("table_awards").delete().eq("id", awardId).select("id");
  if (error) throw new Error(`No se pudo deshacer: ${error.message}`);
  return (data ?? []).length > 0;
}
