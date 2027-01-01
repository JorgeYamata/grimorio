import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabaseClient";
import { changesTopic } from "./realtimeTopic";

// Sala de la mesa en vivo (Supabase Realtime).

// Quién tiene la mesa abierta en este momento. Devuelve los id de usuario conectados.
export function useTablePresence(tableId: string, userId: string, name: string): Set<string> {
  const [online, setOnline] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const channel = client.channel(`sala:${tableId}`, { config: { presence: { key: userId } } });
    channel
      .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(channel.presenceState()))))
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void channel.track({ name });
      });
    return () => {
      void client.removeChannel(channel);
    };
  }, [tableId, userId, name]);

  return online;
}

// Llama a onChange (agrupando ráfagas) cuando cambia la mesa, sus jugadores o, para el DM, un personaje.
// Requiere supabase/sala-en-vivo.sql; sin él simplemente no llegan avisos.
export function useTableChanges(tableId: string, watchCharacters: boolean, onChange: () => void) {
  const callback = useRef(onChange);
  useEffect(() => {
    callback.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!supabase || !tableId) return;
    const client = supabase;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const notify = () => {
      clearTimeout(timer);
      timer = setTimeout(() => callback.current(), 300);
    };
    let channel = client
      .channel(changesTopic(`sala-cambios:${tableId}`))
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "table_members", filter: `table_id=eq.${tableId}` },
        notify,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "game_tables", filter: `id=eq.${tableId}` },
        notify,
      );
    // Las reglas del servidor solo dejan pasar los personajes que el DM puede ver (los de su mesa).
    if (watchCharacters)
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table: "characters" }, notify);
    channel.subscribe();
    // Al regresar a la app (después de una llamada o un mensaje) se pone al día,
    // por si algo cambió mientras el teléfono la tenía dormida.
    const onVisible = () => {
      if (document.visibilityState === "visible") notify();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      void client.removeChannel(channel);
    };
  }, [tableId, watchCharacters]);
}
