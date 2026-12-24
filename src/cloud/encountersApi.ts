import { encounterSchema, type Encounter, type EncounterMonster } from "../models/encounter";
import { supabase } from "./supabaseClient";

// Encuentros preparados del DM (solo él los ve). Requiere supabase/encuentros.sql.

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

function fail(action: string, message: string): never {
  const sqlMissing = /table_encounters/.test(message) ? " (falta correr supabase/encuentros.sql)" : "";
  throw new Error(`No se pudo ${action}: ${message}${sqlMissing}`);
}

export async function listEncounters(tableId: string): Promise<Encounter[]> {
  const { data, error } = await client()
    .from("table_encounters")
    .select("*")
    .eq("table_id", tableId)
    .order("created_at", { ascending: true });
  if (error) fail("cargar los encuentros", error.message);
  return encounterSchema.array().parse(data ?? []);
}

export interface EncounterDraft {
  name: string;
  notes: string;
  monsters: EncounterMonster[];
}

export async function saveEncounter(tableId: string, draft: EncounterDraft, id?: string) {
  const row = { name: draft.name.trim().slice(0, 60), notes: draft.notes.slice(0, 1000), monsters: draft.monsters };
  const { error } = id
    ? await client().from("table_encounters").update(row).eq("id", id)
    : await client()
        .from("table_encounters")
        .insert({ ...row, table_id: tableId });
  if (error) fail("guardar el encuentro", error.message);
}

export async function deleteEncounter(id: string) {
  const { error } = await client().from("table_encounters").delete().eq("id", id);
  if (error) fail("borrar el encuentro", error.message);
}

export async function markEncounterRun(id: string) {
  const { error } = await client()
    .from("table_encounters")
    .update({ last_run_at: new Date().toISOString() })
    .eq("id", id);
  if (error) fail("guardar el encuentro", error.message);
}
