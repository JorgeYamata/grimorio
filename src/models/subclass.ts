import { z } from "zod";
import { abilitySchema, damageTypeSchema, editionSchema, skillIdSchema } from "./character";

// Qué hace un rasgo de una subclase creada por el jugador. Se eligen de una lista para que la hoja pueda
// calcularlos; "other" es solo texto (con un botón para tirar dados si tiene).
const diceText = z
  .string()
  .trim()
  .regex(/^\d{1,2}d\d{1,3}(\s*[+-]\s*\d{1,3})?$/i, "los dados se escriben como 1d6 o 2d8+3");

export const subclassEffectSchema = z.discriminatedUnion("kind", [
  // Competencia (o pericia) en una habilidad.
  z.object({ kind: z.literal("skill"), skill: skillIdSchema, expertise: z.boolean().default(false) }),
  // Competencia en una tirada de salvación.
  z.object({ kind: z.literal("save"), ability: abilitySchema }),
  // Armaduras, armas, herramientas o idiomas (se muestran en la hoja como texto).
  z.object({ kind: z.literal("proficiency"), text: z.string().trim().min(1, "escribe en qué eres competente") }),
  // Bono fijo (y opcionalmente el bonificador por competencia) a un valor de la hoja.
  z.object({
    kind: z.literal("bonus"),
    target: z.enum(["ac", "attack", "damage", "save", "initiative", "speed"]),
    value: z.number().int().min(-10).max(30),
    addProficiency: z.boolean().default(false),
    condition: z.enum(["always", "armored"]).default("always"),
  }),
  // Daño extra en los ataques: "1d6 de fuego".
  z.object({
    kind: z.literal("extraDamage"),
    dice: diceText,
    damageType: damageTypeSchema.nullable().default(null),
    note: z.string().trim().default(""), // "una vez por turno", "con armas cuerpo a cuerpo"…
  }),
  // Recurso con usos que se recuperan al descansar (con botón "Usar" en la hoja).
  z.object({
    kind: z.literal("resource"),
    name: z.string().trim().min(1, "el recurso necesita un nombre"),
    uses: z.enum(["fixed", "proficiency", "ability"]),
    fixed: z.number().int().min(1).max(20).default(1),
    ability: abilitySchema.default("wis"),
    recharge: z.enum(["short", "long"]),
    dice: diceText.or(z.literal("")).default(""), // dados que se tiran al usarlo (opcional)
  }),
  // Hechizos que siempre tienes preparados (por nombre, como salen en el catálogo).
  z.object({
    kind: z.literal("spells"),
    spells: z.array(z.string().trim().min(1)).min(1, "agrega al menos un hechizo"),
  }),
  // Ventaja (o desventaja) en un tipo de tirada; la hoja la aplica sola al tirar.
  z.object({
    kind: z.literal("advantage"),
    mode: z.enum(["advantage", "disadvantage"]),
    on: z.enum(["check", "save", "attack", "initiative"]),
    ability: abilitySchema.nullable().default(null), // solo pruebas o salvaciones de esa característica
    skill: skillIdSchema.nullable().default(null), // solo esa habilidad (pruebas)
  }),
  // PG máximos extra por cada nivel de la clase.
  z.object({ kind: z.literal("hp"), perLevel: z.number().int().min(1).max(5) }),
  // Cualquier otra cosa: solo texto, con dados opcionales para tirar desde la hoja.
  z.object({
    kind: z.literal("other"),
    text: z.string().trim().min(1, "describe el efecto"),
    dice: diceText.or(z.literal("")).default(""),
  }),
]);

export type SubclassEffect = z.infer<typeof subclassEffectSchema>;
export type SubclassEffectKind = SubclassEffect["kind"];

// Subclase de un paquete de contenido o creada en el asistente (id "pack:<paquete>:<edición>:<clave>").
// Tiene la misma forma que las del SRD, así la hoja muestra sus rasgos igual.
export const subclassFeatureSchema = z.object({
  level: z.number().int().min(1, "el nivel del rasgo va de 1 a 20").max(20, "el nivel del rasgo va de 1 a 20"),
  name: z.string().trim().min(1, "un rasgo no tiene nombre"),
  description: z.string().trim().default(""),
  effects: z.array(subclassEffectSchema).default([]),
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
export type CustomSubclassFeature = z.infer<typeof subclassFeatureSchema>;

// Las subclases del asistente viven en un "paquete" propio: así se sincronizan con la cuenta y el DM
// puede compartirlas en su mesa como cualquier otro paquete.
export const OWN_SUBCLASS_PACK = { slug: "mis-subclases", name: "Mis subclases" } as const;
export const isOwnSubclass = (subclass: Pick<CustomSubclass, "id">) =>
  subclass.id.startsWith(`pack:${OWN_SUBCLASS_PACK.slug}:`);
