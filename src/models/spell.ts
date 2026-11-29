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
  id: z.string().min(1), // p. ej. "srd521:fireball"; el prefijo indica la fuente
  edition: editionSchema,
  source: z.string().min(1), // "SRD 5.1", "SRD 5.2.1", "Personalizado"…
  name: z.string().trim().min(1, "El hechizo necesita un nombre"),
  level: z.number().int().min(0).max(9), // 0 = truco
  school: spellSchoolSchema,
  castingTime: z.string().min(1),
  range: z.string().min(1),
  components: z.object({
    verbal: z.boolean(),
    somatic: z.boolean(),
    material: z.boolean(),
    materialDescription: z.string().default(""),
  }),
  duration: z.string().min(1),
  concentration: z.boolean(),
  ritual: z.boolean(),
  classes: z.array(spellClassSchema),
  description: z.string(),
  higherLevels: z.string().default(""),
});

export type SpellSchool = z.infer<typeof spellSchoolSchema>;
export type SpellClass = z.infer<typeof spellClassSchema>;
export type Spell = z.infer<typeof spellSchema>;