import { z } from "zod";
import { editionSchema } from "./character";

// Subclase que trae un paquete de contenido (id "pack:<paquete>:<edición>:<clave>").
// Tiene la misma forma que las del SRD, así la hoja muestra sus rasgos igual.
export const subclassFeatureSchema = z.object({
  level: z.number().int().min(1, "el nivel del rasgo va de 1 a 20").max(20, "el nivel del rasgo va de 1 a 20"),
  name: z.string().trim().min(1, "un rasgo no tiene nombre"),
  description: z.string().trim().default(""),
});

export const customSubclassSchema = z.object({
  id: z.string().min(1),
  edition: editionSchema,
  classId: z.string().min(1),
  name: z.string().trim().min(1, "falta el nombre"),
  source: z.string().trim().default(""),
  aliases: z.array(z.string()).default([]),
  intro: z.string().trim().default(""),
  features: z.array(subclassFeatureSchema).default([]),
  updatedAt: z.string(),
});

export type CustomSubclass = z.infer<typeof customSubclassSchema>;
