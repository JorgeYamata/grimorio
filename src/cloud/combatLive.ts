import { liveQuery } from "dexie";
import { useEffect, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { db } from "../db/database";
import type { Character } from "../models/character";
import { supabase } from "./supabaseClient";

// Atajo en tiempo real para el combate: cuando cambian los PG, los estados o la concentración de un personaje,
// su app lo avisa al instante a la mesa (mensaje directo de Supabase Realtime, sin pasar por la base de datos).
// El DM lo ve en menos de un segundo; la sincronización normal llega después y confirma el dato.

export interface CombatState {
  characterId: string;
  hpCurrent: number;
  hpMax: number;
  hpTemp: number;
  conditions: string[];
  concentration: string | null;
  deathSaves: Character["combat"]["deathSaves"];
}

export function combatState(character: Character): CombatState {
  return {
    characterId: character.id,
    hpCurrent: character.combat.hpCurrent,
    hpMax: character.combat.hpMax,
    hpTemp: character.combat.hpTemp,
    conditions: character.combat.conditions,
    concentration: character.spellcasting.concentration,
    deathSaves: character.combat.deathSaves,
  };
}

// Aplica un aviso a la copia que el DM tiene del personaje.
export function applyCombatState(character: Character, state: CombatState): Character {
  return {
    ...character,
    combat: {
      ...character.combat,
      hpCurrent: state.hpCurrent,
      hpMax: state.hpMax,
      hpTemp: state.hpTemp,
      conditions: state.conditions,
      deathSaves: state.deathSaves,
    },
    spellcasting: { ...character.spellcasting, concentration: state.concentration },
  };
}

const EVENT = "estado";
const channelName = (tableId: string) => `combate-vivo:${tableId}`;

// ---------- Jugador: avisa sus cambios ----------

const channels = new Map<string, RealtimeChannel>();

function channelFor(tableId: string): RealtimeChannel | null {
  if (!supabase) return null;
  let channel = channels.get(tableId);
  if (!channel) {
    channel = supabase.channel(channelName(tableId), { config: { broadcast: { self: false } } });
    channel.subscribe();
    channels.set(tableId, channel);
  }
  return channel;
}

// Vigila los personajes de este aparato y avisa a su mesa cuando cambia algo del combate.
export function startCombatBroadcast(): () => void {
  if (!supabase) return () => undefined;
  const last = new Map<string, string>(); // firma por personaje, para avisar solo cuando cambia
  let first = true;
  const subscription = liveQuery(() => db.characters.toArray()).subscribe((characters) => {
    for (const character of characters) {
      if (character.deletedAt !== null) continue;
      const state = combatState(character);
      const signature = JSON.stringify(state);
      const changed = last.get(character.id) !== signature;
      last.set(character.id, signature);
      if (first || !changed || !character.dmTable) continue;
      const channel = channelFor(character.dmTable.id);
      void channel?.send({ type: "broadcast", event: EVENT, payload: state });
    }
    first = false;
  });
  return () => {
    subscription.unsubscribe();
    for (const channel of channels.values()) void supabase?.removeChannel(channel);
    channels.clear();
  };
}

// ---------- DM: escucha los avisos de su mesa ----------

export function useCombatStates(tableId: string, enabled: boolean, onState: (state: CombatState) => void) {
  const callback = useRef(onState);
  useEffect(() => {
    callback.current = onState;
  }, [onState]);

  useEffect(() => {
    if (!enabled || !supabase || !tableId) return;
    const client = supabase;
    const channel = client
      .channel(channelName(tableId), { config: { broadcast: { self: false } } })
      .on("broadcast", { event: EVENT }, ({ payload }) => {
        const state = payload as Partial<CombatState>;
        if (typeof state?.characterId === "string" && typeof state.hpCurrent === "number") {
          callback.current(state as CombatState);
        }
      })
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [tableId, enabled]);
}
