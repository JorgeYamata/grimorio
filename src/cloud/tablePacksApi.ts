import { z } from "zod";
import { db } from "../db/database";
import { sharedPackSchema, type SharedPack } from "../models/sharedPack";
import { spellSchema } from "../models/spell";
import { customSubclassSchema } from "../models/subclass";
import { customFeatSchema } from "../models/customFeat";
import { customItemSchema } from "../models/customItem";
import { supabase } from "./supabaseClient";

// Paquetes compartidos en la mesa (requiere supabase/paquetes-mesa.sql). El DM sube una copia de un paquete
// que tiene instalado; los jugadores la bajan al sincronizar y la ven en su buscador y en el menú de subclases.

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

const missingSql = (message: string) => /table_packs/.test(message);

function fail(action: string, message: string): never {
  throw new Error(
    `No se pudo ${action}: ${message}${missingSql(message) ? " (falta correr supabase/paquetes-mesa.sql)" : ""}`,
  );
}

const rowSchema = z.object({
  table_id: z.string(),
  slug: z.string(),
  name: z.string(),
  spells: z.array(spellSchema),
  subclasses: z.array(customSubclassSchema),
  feats: z.array(customFeatSchema).default([]), // columna de supabase/dotes.sql (puede no existir todavía)
  items: z.array(customItemSchema).default([]), // columna de supabase/objetos.sql (puede no existir todavía)
  updated_at: z.string(),
});

const toShared = (row: z.infer<typeof rowSchema>): SharedPack => ({
  key: `${row.table_id}:${row.slug}`,
  tableId: row.table_id,
  slug: row.slug,
  name: row.name,
  spells: row.spells,
  subclasses: row.subclasses,
  feats: row.feats,
  items: row.items,
  updatedAt: row.updated_at,
});

export interface TablePackSummary {
  slug: string;
  name: string;
  spellCount: number;
  subclassCount: number;
  featCount: number;
  itemCount: number;
  updatedAt: string;
}

export async function listTablePacks(tableId: string): Promise<TablePackSummary[]> {
  const { data, error } = await client()
    .from("table_packs")
    .select("*") // con "*" funciona aunque aún no exista la columna de dotes
    .eq("table_id", tableId)
    .order("name");
  if (error) fail("cargar los paquetes de la mesa", error.message);
  return (data ?? []).map((row) => ({
    slug: row.slug as string,
    name: row.name as string,
    spellCount: Array.isArray(row.spells) ? row.spells.length : 0,
    subclassCount: Array.isArray(row.subclasses) ? row.subclasses.length : 0,
    featCount: Array.isArray(row.feats) ? row.feats.length : 0,
    itemCount: Array.isArray(row.items) ? row.items.length : 0,
    updatedAt: row.updated_at as string,
  }));
}

// Sube (o actualiza) la copia de un paquete instalado en este dispositivo.
export async function shareTablePack(tableId: string, slug: string): Promise<TablePackSummary> {
  const prefix = `pack:${slug}:`;
  const [spells, subclasses, feats, items] = await Promise.all([
    db.spells.filter((spell) => spell.id.startsWith(prefix)).toArray(),
    db.subclasses.filter((subclass) => subclass.id.startsWith(prefix)).toArray(),
    db.feats.filter((feat) => feat.id.startsWith(prefix)).toArray(),
    db.items.filter((item) => item.id.startsWith(prefix)).toArray(),
  ]);
  if (spells.length + subclasses.length + feats.length + items.length === 0)
    throw new Error("Ese paquete ya no está instalado en este dispositivo.");
  const name = spells[0]?.source || subclasses[0]?.source || feats[0]?.source || items[0]?.source || slug;
  const updatedAt = new Date().toISOString();
  // La columna de dotes solo se manda si hay dotes (así sigue funcionando sin supabase/dotes.sql).
  const { error } = await client()
    .from("table_packs")
    .upsert({
      table_id: tableId,
      slug,
      name,
      spells,
      subclasses,
      ...(feats.length > 0 ? { feats } : {}),
      ...(items.length > 0 ? { items } : {}),
      updated_at: updatedAt,
    });
  if (error)
    fail(
      "compartir el paquete",
      error.message +
        (/feats/.test(error.message) ? " (falta correr supabase/dotes.sql)" : "") +
        (/items/.test(error.message) ? " (falta correr supabase/objetos.sql)" : ""),
    );
  return {
    slug,
    name,
    spellCount: spells.length,
    subclassCount: subclasses.length,
    featCount: feats.length,
    itemCount: items.length,
    updatedAt,
  };
}

export async function removeTablePack(tableId: string, slug: string): Promise<void> {
  const { error } = await client().from("table_packs").delete().eq("table_id", tableId).eq("slug", slug);
  if (error) fail("quitar el paquete", error.message);
  await db.sharedPacks.delete(`${tableId}:${slug}`);
}

// Baja todos los paquetes de las mesas donde estás (las reglas de Supabase solo devuelven esos) y reemplaza
// la copia local: lo que el DM quitó, o las mesas de las que saliste, desaparecen.
export async function refreshSharedPacks(): Promise<void> {
  if (!supabase) return;
  const { data, error } = await supabase.from("table_packs").select("*");
  if (error) {
    if (missingSql(error.message)) return; // sin el SQL todavía: no hay paquetes compartidos
    throw new Error(error.message);
  }
  const packs: SharedPack[] = [];
  for (const row of data ?? []) {
    const parsed = rowSchema.safeParse(row);
    if (parsed.success) packs.push(sharedPackSchema.parse(toShared(parsed.data)));
  }
  await db.transaction("rw", db.sharedPacks, async () => {
    await db.sharedPacks.clear();
    await db.sharedPacks.bulkPut(packs);
  });
}
