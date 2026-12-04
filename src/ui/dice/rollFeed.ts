import { supabase } from "../../cloud/supabaseClient";
import { tableRollSchema } from "../../models/tableRoll";
import { receiveRemoteRoll } from "./diceStore";

// Escucha en tiempo real las tiradas de todas mis mesas.
// El servidor solo envía las que tengo permiso de ver (las reglas RLS también aplican aquí).
export function startRollFeed(userId: string): () => void {
  if (!supabase) return () => {};
  const client = supabase;
  const channel = client
    .channel(`tiradas-${userId}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "table_rolls" }, (payload) => {
      const parsed = tableRollSchema.safeParse(payload.new);
      if (parsed.success) receiveRemoteRoll(parsed.data);
    })
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}
