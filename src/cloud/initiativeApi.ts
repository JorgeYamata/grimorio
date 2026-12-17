import { useEffect, useState } from "react";
import { initiativeEntrySchema, type InitiativeEntry } from "../models/initiative";
import type { RollMode } from "../rules/dice";
import { supabase } from "./supabaseClient";

// Orden de iniciativa de la mesa (requiere supabase/iniciativa.sql).

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

function fail(action: string, message: string): never {
  const spanish = /[áéíóúñ¿]|mesa|DM|iniciativa/i.test(message);
  throw new Error(spanish ? message : `No se pudo ${action}: ${message}`);
}

export async function listInitiative(tableId: string): Promise<InitiativeEntry[]> {
  const { data, error } = await client().from("table_initiative").select("*").eq("table_id", tableId);
  if (error) fail("cargar la iniciativa", error.message);
  return initiativeEntrySchema.array().parse(data);
}

// El d20 lo tira el servidor. Jugador: su personaje. DM: un enemigo nuevo (tirada oculta).
export async function rollInitiative(tableId: string, name: string, bonus: number, mode: RollMode = "normal") {
  const { error } = await client().rpc("roll_initiative", {
    p_table: tableId,
    p_name: name,
    p_bonus: bonus,
    p_mode: mode,
  });
  if (error) fail("tirar iniciativa", error.message);
}

// Solo el DM: tira por un jugador de la mesa (requiere supabase/iniciativa-2.sql).
export async function rollInitiativeFor(tableId: string, userId: string, name: string, bonus: number) {
  const { error } = await client().rpc("roll_initiative_for", {
    p_table: tableId,
    p_user: userId,
    p_name: name,
    p_bonus: bonus,
  });
  if (error) fail("tirar por el jugador", error.message);
}

// Solo el DM: un enemigo (o un jugador, con userId) con un valor que ya tiene.
export async function addInitiativeEntry(
  tableId: string,
  name: string,
  initiative: number,
  bonus: number,
  userId: string | null = null,
) {
  const { error } = await client()
    .from("table_initiative")
    .insert({ table_id: tableId, name, initiative, bonus, user_id: userId });
  if (error) fail("agregar a la iniciativa", error.message);
}

export async function setInitiativeValue(entryId: string, initiative: number) {
  const { error } = await client().from("table_initiative").update({ initiative }).eq("id", entryId);
  if (error) fail("cambiar la iniciativa", error.message);
}

export async function removeInitiativeEntry(entryId: string) {
  const { error } = await client().from("table_initiative").delete().eq("id", entryId);
  if (error) fail("quitar de la iniciativa", error.message);
}

// Solo el DM: de quién es el turno y en qué ronda va.
export async function setInitiativeTurn(tableId: string, turn: string | null, round: number) {
  const { error } = await client()
    .from("game_tables")
    .update({ initiative_turn: turn, initiative_round: round })
    .eq("id", tableId);
  if (error) fail("cambiar el turno", error.message);
}

export async function endCombat(tableId: string) {
  const { error } = await client().from("table_initiative").delete().eq("table_id", tableId);
  if (error) fail("terminar el combate", error.message);
  await setInitiativeTurn(tableId, null, 0);
}

// Lista en vivo: se vuelve a cargar cuando alguien tira, el DM agrega o quita.
export function useInitiative(tableId: string): { entries: InitiativeEntry[]; error: string; reload: () => void } {
  const [entries, setEntries] = useState<InitiativeEntry[]>([]);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listInitiative(tableId)
      .then((result) => {
        if (cancelled) return;
        setEntries(result);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la iniciativa.");
      });
    return () => {
      cancelled = true;
    };
  }, [tableId, reloadKey]);

  useEffect(() => {
    if (!supabase) return;
    const realtime = supabase;
    const channel = realtime
      .channel(`iniciativa:${tableId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "table_initiative", filter: `table_id=eq.${tableId}` },
        () => setReloadKey((key) => key + 1),
      )
      .subscribe();
    return () => {
      void realtime.removeChannel(channel);
    };
  }, [tableId]);

  return { entries, error, reload: () => setReloadKey((key) => key + 1) };
}
