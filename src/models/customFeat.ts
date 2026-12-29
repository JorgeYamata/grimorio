import { z } from "zod";
import { editionSchema, featCategorySchema, featEffectSchema, itemEffectSchema } from "./character";

// Dote de un paquete de contenido (tus libros). Id "pack:<paquete>:<edición>:<clave>".
// Se guarda en tu dispositivo y tu cuenta, y puede compartirse en una mesa; la app pública solo trae el SRD.
export const customFeatSchema = z.object({
  id: z.string().min(1),
  edition: editionSchema,
  name: z.string().trim().min(1, "La dote necesita un nombre").max(80, "El nombre es demasiado largo"),
  category: featCategorySchema,
  source: z.string().trim().min(1), // nombre del paquete
  prerequisite: z.string().trim().max(200).default(""),
  description: z.string().max(20000).default(""),
  effects: z.array(featEffectSchema).max(20).default([]), // CA, iniciativa, velocidad, PG
  sheetEffects: z.array(itemEffectSchema).max(20).default([]), // salvaciones, ventajas, daño con armas…
  updatedAt: z.string(),
});

export type CustomFeat = z.infer<typeof customFeatSchema>;
