import { z } from "zod";
import { abilitySchema, damageTypeSchema, editionSchema } from "./character";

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
export const spellClassSchema = z.enum([
  "bard",
  "cleric",
  "druid",
  "paladin",
  "ranger",
  "sorcerer",
  "warlock",
  "wizard",
]);

// Solo dados, sin números sueltos: "8d6", "1d10", "2d8+1d6". Vacío = sin tirada.
const DICE_ONLY = /^(\d*d\d+)(\+\d*d\d+)*$/i;
const diceText = (message: string) =>
  z
    .string()
    .trim()
    .default("")
    .refine((value) => value === "" || DICE_ONLY.test(value.replace(/\s+/g, "")), message);

// Qué se tira al lanzar el hechizo.
// attack = tirada de ataque de conjuro · save = el objetivo hace una salvación contra tu CD
// auto = impacta sin tirar (Proyectil mágico) · heal = curación
export const spellResolutionSchema = z.enum(["attack", "save", "auto", "heal"]);
// Cómo mejoran los trucos en los niveles de personaje 5, 11 y 17:
// dice = más dados (Descarga de fuego) · instances = más rayos (Descarga sobrenatural) · none = no mejoran.
export const cantripScalingSchema = z.enum(["none", "dice", "instances"]);

export const spellEffectSchema = z.object({
  resolution: spellResolutionSchema,
  save: abilitySchema.nullable().default(null), // característica de la salvación (si resolution = save)
  halfOnSave: z.boolean().default(false), // mitad de daño si supera la salvación
  dice: diceText('Los dados del efecto deben ser como "8d6" o "1d10".'), // por cada rayo o dardo
  addModifier: z.boolean().default(false), // suma tu modificador de característica para conjuros
  bonus: z.number().int().default(0), // número fijo que se suma (el +1 de cada dardo de Proyectil mágico)
  damageType: damageTypeSchema.nullable().default(null), // null en curaciones
  instances: z.number().int().min(1, "Debe haber al menos un rayo o dardo").default(1),
  upcastDice: diceText('Los dados extra deben ser como "1d6".'), // dados extra a niveles superiores
  upcastEvery: z.number().int().min(1, "Debe ser 1 o más").default(1), // cada cuántos niveles de espacio
  upcastInstances: z.number().int().min(0).default(0), // rayos o dardos extra por nivel de espacio
  cantripScaling: cantripScalingSchema.default("none"),
});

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
  // Tiradas al lanzarlo. null = no tiene tiradas (Luz, Escudo, Bendecir…).
  effect: spellEffectSchema.nullable().default(null),
  // Fecha del último cambio (solo hechizos personalizados; sirve para sincronizar entre dispositivos).
  updatedAt: z.string().optional(),
});

// Lo que se pide para crear o editar un hechizo personalizado.
// El id lo genera la app; la fuente es opcional ("Personalizado" si se deja vacía).
export const customSpellInputSchema = spellSchema
  .omit({ id: true, source: true, updatedAt: true })
  .extend({ source: z.string().trim().default("") });

export type SpellResolution = z.infer<typeof spellResolutionSchema>;
export type CantripScaling = z.infer<typeof cantripScalingSchema>;
export type SpellEffect = z.infer<typeof spellEffectSchema>;
export type SpellEffectInput = z.input<typeof spellEffectSchema>;
export type SpellSchool = z.infer<typeof spellSchoolSchema>;
export type SpellClass = z.infer<typeof spellClassSchema>;
export type Spell = z.infer<typeof spellSchema>;
export type CustomSpellInput = z.input<typeof customSpellInputSchema>;
