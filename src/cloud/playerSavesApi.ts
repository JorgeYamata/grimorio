import { useEffect, useState } from "react";
import type { Ability } from "../models/character";
import { playerSaveSchema, type PlayerSave } from "../models/saves";
import { supabase } from "./supabaseClient";
import { changesTopic } from "./realtimeTopic";

// Salvaciones que el DM pide a los jugadores (supabase/salvaciones-jugadores.sql).

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

function fail(action: string, message: string): never {
  const sqlMissing = /condition/.test(message)
    ? " (falta correr supabase/estados-y-xp.sql)"
    : /table_player_saves/.test(message)
      ? " (falta correr supabase/salvaciones-jugadores.sql)"
      : "";
  throw new Error(`No se pudo ${action}: ${message}${sqlMissing}`);
}

export interface PlayerSaveAsk {
  tableId: string;
  source: string;
  label: string;
  ability: Ability;
  dc: number;
  amount: number | null;
  damageType: string | null;
  halfOnSave: boolean;
  condition?: string | null; // estado que queda si falla
  targets: { userId: string; characterId: string | null }[];
}

// Solo el DM: una petición por jugador.
export async function askPlayerSaves(ask: PlayerSaveAsk) {
  const rows = ask.targets.map((target) => ({
    table_id: ask.tableId,
    target_user: target.userId,
    character_id: target.characterId,
    source: ask.source.slice(0, 60),
    label: ask.label.slice(0, 80),
    ability: ask.ability,
    dc: ask.dc,
    amount: ask.amount && ask.amount > 0 ? Math.min(999, ask.amount) : null,
    damage_type: ask.damageType?.slice(0, 30) ?? null,
    half_on_save: ask.halfOnSave,
    // Solo se manda si hay estado, así sigue funcionando aunque no hayan corrido estados-y-xp.sql.
    ...(ask.condition ? { condition: ask.condition } : {}),
  }));
  const { error } = await client().from("table_player_saves").insert(rows);
  if (error) fail("pedir la salvación", error.message);
}

export async function cancelPlayerSave(id: string) {
  const { error } = await client().from("table_player_saves").update({ status: "cancelled" }).eq("id", id);
  if (error) fail("cancelar la salvación", error.message);
}

// Jugador: sus salvaciones pendientes.
export async function listMyPendingSaves(userId: string): Promise<PlayerSave[]> {
  const { data, error } = await client()
    .from("table_player_saves")
    .select("*")
    .eq("target_user", userId)
    .eq("status", "pending")
    .order("created_at");
  if (error) throw new Error(error.message);
  return playerSaveSchema.array().parse(data);
}

// Jugador: la "toma" antes de tirar (por si tiene la app abierta en dos aparatos). false si ya la tomó otro.
export async function claimPlayerSave(id: string): Promise<boolean> {
  const { data, error } = await client()
    .from("table_player_saves")
    .update({ status: "rolled", rolled_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

export async function recordPlayerSave(id: string, total: number, passed: boolean, damageTaken: number) {
  const { error } = await client()
    .from("table_player_saves")
    .update({ total, passed, damage_taken: damageTaken })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

// Solo el DM: anota el daño que aplicó después (cuando la salvación se pidió sin daño).
export async function setSaveDamageTaken(id: string, damageTaken: number) {
  const { error } = await client().from("table_player_saves").update({ damage_taken: damageTaken }).eq("id", id);
  if (error) throw new Error(error.message);
}

// Solo el DM: las últimas salvaciones que pidió en esta mesa, en vivo.
export function usePlayerSaveResults(tableId: string, enabled: boolean): PlayerSave[] {
  const [saves, setSaves] = useState<PlayerSave[]>([]);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled || !supabase) return;
    let cancelled = false;
    supabase
      .from("table_player_saves")
      .select("*")
      .eq("table_id", tableId)
      .neq("status", "cancelled")
      .order("created_at", { ascending: false })
      .limit(8)
      .then(({ data, error }) => {
        if (cancelled || error) return; // sin el SQL: no hay salvaciones
        setSaves(playerSaveSchema.array().parse(data));
      });
    return () => {
      cancelled = true;
    };
  }, [tableId, enabled, reloadKey]);

  useEffect(() => {
    if (!enabled || !supabase) return;
    const realtime = supabase;
    const channel = realtime
      .channel(changesTopic(`salvaciones-jugadores:${tableId}`))
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "table_player_saves", filter: `table_id=eq.${tableId}` },
        () => setReloadKey((key) => key + 1),
      )
      .subscribe();
    return () => {
      void realtime.removeChannel(channel);
    };
  }, [tableId, enabled]);

  return saves;
}

// Solo el DM: borra el historial de salvaciones y de golpes de su mesa (requiere supabase/limpiar-historial.sql).
export async function clearCombatHistory(tableId: string) {
  const saves = await client().from("table_player_saves").delete().eq("table_id", tableId).neq("status", "pending");
  const hits = await client().from("table_enemy_hits").delete().eq("table_id", tableId);
  const error = saves.error ?? hits.error;
  if (error) throw new Error(`No se pudo limpiar el historial: ${error.message}`);
}
