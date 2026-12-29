import { z } from "zod";
import { spellSchema } from "./spell";
import { customSubclassSchema } from "./subclass";
import { customFeatSchema } from "./customFeat";
import { customItemSchema } from "./customItem";

// Paquete que el DM compartió en una mesa. Se guarda en el dispositivo de cada jugador (no en su cuenta):
// si sale de la mesa o el DM lo quita, desaparece en la siguiente sincronización.
export const sharedPackSchema = z.object({
  key: z.string(), // "<mesa>:<paquete>"
  tableId: z.string(),
  slug: z.string(),
  name: z.string(),
  spells: z.array(spellSchema),
  subclasses: z.array(customSubclassSchema),
  feats: z.array(customFeatSchema).default([]),
  items: z.array(customItemSchema).default([]),
  updatedAt: z.string(),
});

export type SharedPack = z.infer<typeof sharedPackSchema>;

// Lo propio va primero: si el DM también tiene el paquete instalado, no sale repetido.
export function mergeById<T extends { id: string }>(own: T[], shared: T[]): T[] {
  const seen = new Set(own.map((item) => item.id));
  const extra = shared.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
  return [...own, ...extra];
}
