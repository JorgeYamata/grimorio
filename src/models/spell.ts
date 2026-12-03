import { z } from "zod";
import { editionSchema } from "./character";

export const spellSchoolSchema = z.enum([
  "abjuration",
  "conjuration",
  "divination",
  "enchantment",
  "evocation",
  "illusion",
  "necromancy",
  "transmutation",
]);

// Clases con lista de conjuros en el SRD.
export const spellClassSchema = z.enum(["bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"]);

export const spellSchema = z.object({
  id: z.string().min(1), // "srd521:fireball", "custom:…"; el prefijo indica la fuente
  edition: editionSchema,
  source: z.string().trim().min(1, "Indica la fuente"), // "SRD 5.1", "SRD 5.2.1", "Personalizado"…
  name: z.string().trim().min(1, "El hechizo necesita un nombre").max(80, "El nombre es demasiado largo"),
  level: z.number().int().min(0, "El nivel va de 0 (truco) a 9").max(9, "El nivel va de 0 (truco) a 9"),
  school: spellSchoolSchema,
  castingTime: z.string().trim().min(1, "Indica el tiempo de lanzamiento"),
  range: z.string().trim().min(1, "Indica el alcance"),
  components: z.object({
    verbal: z.boolean(),
    somatic: z.boolean(),
    material: z.boolean(),
    materialDescription: z.string().default(""),
  }),
  duration: z.string().trim().min(1, "Indica la duración"),
  concentration: z.boolean(),
  ritual: z.boolean(),
  classes: z.array(spellClassSchema),
  description: z.string(),
  higherLevels: z.string().default(""),
  // Fecha del último cambio (solo hechizos personalizados; sirve para sincronizar entre dispositivos).
  updatedAt: z.string().optional(),
});

// Lo que se pide para crear o editar un hechizo personalizado.
// El id lo genera la app; la fuente es opcional ("Personalizado" si se deja vacía).
export const customSpellInputSchema = spellSchema
  .omit({ id: true, source: true, updatedAt: true })
  .extend({ source: z.string().trim().default("") });

export type SpellSchool = z.infer<typeof spellSchoolSchema>;
export type SpellClass = z.infer<typeof spellClassSchema>;
export type Spell = z.infer<typeof spellSchema>;
export type CustomSpellInput = z.input<typeof customSpellInputSchema>;
