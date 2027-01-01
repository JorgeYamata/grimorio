import { supabase } from "./supabaseClient";

export const MAP_BUCKET = "mapas";

// Borra las imágenes de los mapas de una mesa. Hay que hacerlo antes de borrar la mesa:
// después, las reglas del servidor ya no dejan tocarlas y se quedarían ocupando espacio.
export async function removeTableMapFiles(tableId: string): Promise<void> {
  if (!supabase) return;
  const bucket = supabase.storage.from(MAP_BUCKET);
  // De 100 en 100, por si quedaron imágenes sueltas.
  for (let round = 0; round < 10; round += 1) {
    const { data, error } = await bucket.list(tableId, { limit: 100 });
    if (error) throw new Error(`No se pudieron borrar las imágenes de los mapas: ${error.message}`);
    if (!data || data.length === 0) return;
    const removed = await bucket.remove(data.map((file) => `${tableId}/${file.name}`));
    if (removed.error) throw new Error(`No se pudieron borrar las imágenes de los mapas: ${removed.error.message}`);
  }
}
