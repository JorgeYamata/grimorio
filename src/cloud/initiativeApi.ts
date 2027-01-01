import { useEffect, useRef, useState } from "react";
import {
  enemyHitSchema,
  initiativeEntrySchema,
  type ConditionEnd,
  type EnemyHit,
  type EnemyHp,
  type InitiativeEntry,
} from "../models/initiative";
import type { RollMode } from "../rules/dice";
import { supabase } from "./supabaseClient";
import { changesTopic } from "./realtimeTopic";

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

// Solo el DM: un enemigo (del bestiario o escrito a mano) con tirada oculta y sus PG
// (requiere supabase/iniciativa-3.sql).
export async function rollMonsterInitiative(
  tableId: string,
  name: string,
  bonus: number,
  monsterId: string | null,
  hp: number | null,
) {
  const { error } = await client().rpc("roll_initiative_monster", {
    p_table: tableId,
    p_name: name,
    p_bonus: bonus,
    p_monster: monsterId,
    p_hp: hp ?? 0,
  });
  if (error) fail("agregar al enemigo", error.message);
}

export interface MonsterToAdd {
  id: string;
  name: string;
  hp: number;
  initiativeBonus: number;
}

// Solo el DM: mete varias copias de una criatura (Goblin 3, Goblin 4… si ya había 2).
// Con "together", todas toman la iniciativa de la primera. Devuelve los nombres que entraron.
export async function addMonstersToInitiative(
  tableId: string,
  monster: MonsterToAdd,
  count: number,
  together: boolean,
) {
  const existing = (await listInitiative(tableId)).filter((entry) => entry.monster_id === monster.id).length;
  const names = Array.from({ length: count }, (_, index) =>
    count === 1 && existing === 0 ? monster.name : `${monster.name} ${existing + index + 1}`,
  );
  for (const name of names) await rollMonsterInitiative(tableId, name, monster.initiativeBonus, monster.id, monster.hp);
  if (together && names.length > 1) {
    const added = (await listInitiative(tableId)).filter((entry) => names.includes(entry.name));
    const first = added.find((entry) => entry.name === names[0]);
    if (first) {
      for (const entry of added) {
        if (entry.id !== first.id) await setInitiativeValue(entry.id, first.initiative);
      }
    }
  }
  return names;
}

// Un jugador daña a una criatura del DM. Los PG se bajan en el servidor y nunca se le muestran
// (requiere supabase/danio-enemigos.sql).
export async function playerDamageEnemy(entryId: string, amount: number, label: string, attacker: string) {
  const { error } = await client().rpc("player_damage_enemy", {
    p_entry: entryId,
    p_amount: amount,
    p_label: label,
    p_attacker: attacker,
  });
  if (error) {
    const sqlMissing = /player_damage_enemy/.test(error.message) ? " (falta correr supabase/danio-enemigos.sql)" : "";
    fail("dañar a la criatura", error.message + sqlMissing);
  }
}

// Solo el DM: los golpes de los jugadores a sus criaturas, en vivo (los más nuevos primero).
export function useEnemyHits(tableId: string, enabled: boolean, onHit: () => void): EnemyHit[] {
  const [hits, setHits] = useState<EnemyHit[]>([]);
  const callback = useRef(onHit);
  useEffect(() => {
    callback.current = onHit;
  }, [onHit]);

  useEffect(() => {
    if (!enabled || !supabase) return;
    const realtime = supabase;
    let cancelled = false;
    realtime
      .from("table_enemy_hits")
      .select("*")
      .eq("table_id", tableId)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (cancelled || error) return; // sin el SQL: no hay registro
        setHits(enemyHitSchema.array().parse(data));
      });
    const channel = realtime
      .channel(changesTopic(`golpes:${tableId}`))
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "table_enemy_hits", filter: `table_id=eq.${tableId}` },
        (payload) => {
          const parsed = enemyHitSchema.safeParse(payload.new);
          if (!parsed.success) return;
          setHits((current) => [parsed.data, ...current].slice(0, 20));
          callback.current();
        },
      )
      .subscribe();
    return () => {
      cancelled = true;
      void realtime.removeChannel(channel);
    };
  }, [tableId, enabled]);

  return hits;
}

// Solo el DM: PG de los enemigos de la mesa, por id de la fila de iniciativa.
export async function listEnemyHp(tableId: string): Promise<Map<string, EnemyHp>> {
  const { data, error } = await client()
    .from("table_initiative_hp")
    .select("entry_id, hp_current, hp_max")
    .eq("table_id", tableId);
  if (error) fail("cargar los PG de los enemigos", error.message);
  const rows = data as { entry_id: string; hp_current: number; hp_max: number }[];
  return new Map(rows.map((row) => [row.entry_id, { current: row.hp_current, max: row.hp_max }]));
}

export async function setEnemyHp(tableId: string, entryId: string, hp: EnemyHp) {
  const { error } = await client()
    .from("table_initiative_hp")
    .upsert({ entry_id: entryId, table_id: tableId, hp_current: hp.current, hp_max: hp.max });
  if (error) fail("guardar los PG", error.message);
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

// Solo el DM: un enemigo (o un jugador, con userId) con un valor que ya tiene. Con hp, guarda sus PG.
export async function addInitiativeEntry(
  tableId: string,
  name: string,
  initiative: number,
  bonus: number,
  userId: string | null = null,
  hp: number | null = null,
) {
  const { data, error } = await client()
    .from("table_initiative")
    .insert({ table_id: tableId, name, initiative, bonus, user_id: userId })
    .select("id")
    .single();
  if (error) fail("agregar a la iniciativa", error.message);
  if (hp && hp > 0) await setEnemyHp(tableId, (data as { id: string }).id, { current: hp, max: hp });
}

export async function setInitiativeValue(entryId: string, initiative: number) {
  const { error } = await client().from("table_initiative").update({ initiative }).eq("id", entryId);
  if (error) fail("cambiar la iniciativa", error.message);
}

// Solo el DM: estados de una criatura (los ve toda la mesa).
// ends: cuándo se quita solo cada estado (supabase/combate-3.sql); se manda solo si la fila ya tiene alguno.
export async function setEntryConditions(entryId: string, conditions: string[], ends?: ConditionEnd[]) {
  const { error } = await client()
    .from("table_initiative")
    .update(ends ? { conditions, condition_ends: ends } : { conditions })
    .eq("id", entryId);
  if (error) {
    const sqlMissing = /conditions/.test(error.message) ? " (falta correr supabase/estados-y-xp.sql)" : "";
    throw new Error(`No se pudo cambiar el estado: ${error.message}${sqlMissing}`);
  }
}

export async function removeInitiativeEntry(entryId: string) {
  const { error } = await client().from("table_initiative").delete().eq("id", entryId);
  if (error) fail("quitar de la iniciativa", error.message);
}

// Solo el DM: de quién es el turno y en qué ronda va.
// Si los jugadores ven si sus ataques impactan (requiere supabase/combate-2.sql).
export async function setShowHits(tableId: string, show: boolean) {
  const { error } = await client().from("game_tables").update({ show_hits: show }).eq("id", tableId);
  if (error) {
    if (/show_hits/.test(error.message)) fail("cambiar el aviso", "falta correr supabase/combate-2.sql en Supabase.");
    fail("cambiar el aviso", error.message);
  }
}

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
    if (!tableId) return; // sin mesa (la hoja de un personaje que no está en combate)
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
    if (!supabase || !tableId) return;
    const realtime = supabase;
    const channel = realtime
      .channel(changesTopic(`iniciativa:${tableId}`))
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "table_initiative", filter: `table_id=eq.${tableId}` },
        () => setReloadKey((key) => key + 1),
      )
      .subscribe();
    // Al regresar a la app se pone al día (los cambios mientras estaba dormida no llegan).
    const onVisible = () => {
      if (document.visibilityState === "visible") setReloadKey((key) => key + 1);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void realtime.removeChannel(channel);
    };
  }, [tableId]);

  return { entries, error, reload: () => setReloadKey((key) => key + 1) };
}
