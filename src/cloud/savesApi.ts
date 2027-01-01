import { useEffect, useState } from "react";
import type { Ability } from "../models/character";
import { saveRequestSchema, type SaveRequest, type SaveResult } from "../models/saves";
import { supabase } from "./supabaseClient";
import { changesTopic } from "./realtimeTopic";

// Salvaciones que los jugadores le piden al DM y curación entre jugadores (supabase/hechizos-combate.sql).

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

function fail(action: string, message: string): never {
  const sqlMissing = /table_save_requests|player_heal_ally|kind/.test(message)
    ? " (falta correr supabase/hechizos-combate.sql)"
    : "";
  throw new Error(`No se pudo ${action}: ${message}${sqlMissing}`);
}

export interface NewSaveRequest {
  tableId: string;
  casterUser: string;
  casterName: string;
  spellName: string;
  ability: Ability;
  dc: number;
  amount: number | null;
  damageType: string | null;
  halfOnSave: boolean;
  targets: { entry_id: string; name: string }[];
}

export async function createSaveRequest(request: NewSaveRequest) {
  const { error } = await client()
    .from("table_save_requests")
    .insert({
      table_id: request.tableId,
      caster_user: request.casterUser,
      caster_name: request.casterName.slice(0, 60),
      spell_name: request.spellName.slice(0, 80),
      ability: request.ability,
      dc: request.dc,
      amount: request.amount && request.amount > 0 ? Math.min(999, request.amount) : null,
      damage_type: request.damageType?.slice(0, 30) ?? null,
      half_on_save: request.halfOnSave,
      targets: request.targets,
    });
  if (error) fail("pedir la salvación", error.message);
}

export async function playerHealAlly(
  tableId: string,
  targetUser: string,
  amount: number,
  label: string,
  caster: string,
) {
  const { error } = await client().rpc("player_heal_ally", {
    p_table: tableId,
    p_target: targetUser,
    p_amount: amount,
    p_label: label,
    p_caster: caster,
  });
  if (error) fail("curar a tu compañero", error.message);
}

// Solo el DM.
export async function resolveSaveRequest(id: string, results: SaveResult[]) {
  const { error } = await client()
    .from("table_save_requests")
    .update({ status: "resolved", results, resolved_at: new Date().toISOString() })
    .eq("id", id);
  if (error) fail("guardar las salvaciones", error.message);
}

export async function cancelSaveRequest(id: string) {
  const { error } = await client()
    .from("table_save_requests")
    .update({ status: "cancelled", resolved_at: new Date().toISOString() })
    .eq("id", id);
  if (error) fail("descartar la salvación", error.message);
}

// Solo el DM: salvaciones pendientes de su mesa, en vivo.
export function useSaveRequests(tableId: string, enabled: boolean): { requests: SaveRequest[]; reload: () => void } {
  const [requests, setRequests] = useState<SaveRequest[]>([]);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled || !supabase) return;
    let cancelled = false;
    supabase
      .from("table_save_requests")
      .select("*")
      .eq("table_id", tableId)
      .eq("status", "pending")
      .order("created_at")
      .then(({ data, error }) => {
        if (cancelled || error) return; // sin el SQL: no hay salvaciones
        setRequests(saveRequestSchema.array().parse(data));
      });
    return () => {
      cancelled = true;
    };
  }, [tableId, enabled, reloadKey]);

  useEffect(() => {
    if (!enabled || !supabase) return;
    const realtime = supabase;
    const channel = realtime
      .channel(changesTopic(`salvaciones:${tableId}`))
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "table_save_requests", filter: `table_id=eq.${tableId}` },
        () => setReloadKey((key) => key + 1),
      )
      .subscribe();
    return () => {
      void realtime.removeChannel(channel);
    };
  }, [tableId, enabled]);

  return { requests, reload: () => setReloadKey((key) => key + 1) };
}
