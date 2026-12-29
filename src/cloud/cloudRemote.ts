import type { SupabaseClient } from "@supabase/supabase-js";
import type { SyncedTable } from "../db/database";
import type { Remote, RemoteRow } from "./syncEngine";

// Nombre de cada tabla en Supabase (ver supabase/schema.sql).
const tableNames: Record<SyncedTable, string> = {
  characters: "characters",
  spells: "custom_spells",
  subclasses: "custom_subclasses",
  feats: "custom_feats",
  items: "custom_items",
};

interface Row {
  id: string;
  updated_at: string;
  data: unknown;
}

// Implementa "Remote" con Supabase. Cada fila pertenece a una cuenta (owner);
// las reglas del servidor impiden leer o cambiar filas de otras cuentas.
export function supabaseRemote(client: SupabaseClient, userId: string): Remote {
  return {
    async list(table) {
      // Solo lo propio: el DM también puede VER personajes de sus jugadores, pero no deben copiarse como suyos.
      const { data, error } = await client.from(tableNames[table]).select("id, updated_at, data").eq("owner", userId);
      if (error) throw new Error(`No se pudo leer de la nube: ${error.message}`);
      return (data as Row[]).map((row): RemoteRow => ({ id: row.id, updatedAt: row.updated_at, data: row.data }));
    },

    async upsert(table, rows) {
      const payload = rows.map((row) => ({ owner: userId, id: row.id, updated_at: row.updatedAt, data: row.data }));
      const { error } = await client.from(tableNames[table]).upsert(payload, { onConflict: "owner,id" });
      if (error) throw new Error(`No se pudo subir a la nube: ${error.message}`);
    },

    async remove(table, ids) {
      const { error } = await client.from(tableNames[table]).delete().eq("owner", userId).in("id", ids);
      if (error) throw new Error(`No se pudo borrar en la nube: ${error.message}`);
    },
  };
}
