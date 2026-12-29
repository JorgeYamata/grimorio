import { z } from "zod";
import { editionSchema, inventoryItemSchema } from "./character";

// Objeto de un paquete de contenido (armas, armaduras, objetos mágicos, pociones de tus libros).
// Id "pack:<paquete>:<edición o todas>:<clave>". "item" es la plantilla que se copia al inventario.
export const customItemSchema = z.object({
  id: z.string().min(1),
  edition: editionSchema.nullable().default(null), // null = sirve en 2014 y 2024
  source: z.string().trim().min(1), // nombre del paquete
  item: inventoryItemSchema.omit({ id: true }),
  updatedAt: z.string(),
});

export type CustomItem = z.infer<typeof customItemSchema>;
