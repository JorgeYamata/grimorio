import { z } from "zod";

// Versión del formato de datos. Al cambiar la forma del personaje se sube este número
// y se agrega una migración en migrations.ts para convertir los personajes guardados.
export const CURRENT_SCHEMA_VERSION = 2;

export const editionSchema = z.enum(["2014", "2024"]);
export const abilitySchema = z.enum(["str", "dex", "con", "int", "wis", "cha"]);

export const skillIdSchema = z.enum([
  "acrobatics",
  "animalHandling",
  "arcana",
  "athletics",
  "deception",
  "history",
  "insight",
  "intimidation",
  "investigation",
  "medicine",
  "nature",
  "perception",
  "performance",
  "persuasion",
  "religion",
  "sleightOfHand",
  "stealth",
  "survival",
]);

// none = sin competencia · half = media competencia (p. ej. "Aprendiz de mucho" del bardo)
// proficient = competencia · expertise = pericia (doble bonificador)
export const proficiencyLevelSchema = z.enum(["none", "half", "proficient", "expertise"]);

const abilityScore = z.number().int("Debe ser un número entero").min(1, "El mínimo es 1").max(30, "El máximo es 30");

export const characterClassSchema = z.object({
  name: z.string().trim().min(1, "La clase necesita un nombre"),
  subclass: z.string().trim().default(""),
  level: z.number().int().min(1, "El nivel debe ser 1 o mayor"), // sin máximo: reglas de la casa
});

const proficienciesSchema = z.object({
  saves: z.array(abilitySchema),
  // Solo se guardan las habilidades con algún nivel de competencia; las demás son "none".
  skills: z.array(
    z.object({
      id: skillIdSchema,
      level: proficiencyLevelSchema.exclude(["none"]),
    }),
  ),
});

const combatSchema = z
  .object({
    hpMax: z.number().int("Debe ser un número entero").min(1, "Los PG máximos deben ser al menos 1"),
    hpCurrent: z.number().int("Debe ser un número entero").min(0, "Los PG no pueden ser negativos"),
    hpTemp: z.number().int("Debe ser un número entero").min(0, "Los PG temporales no pueden ser negativos"),
    speed: z.number().int("Debe ser un número entero").min(0, "La velocidad no puede ser negativa"),
    deathSaves: z.object({
      successes: z.number().int().min(0).max(3),
      failures: z.number().int().min(0).max(3),
    }),
    conditions: z.array(z.string()),
    exhaustion: z.number().int().min(0).max(6),
  })
  .refine((combat) => combat.hpCurrent <= combat.hpMax, {
    message: "Los PG actuales no pueden superar los máximos",
    path: ["hpCurrent"],
  });

export const characterSchema = z.object({
  id: z.string().min(1),
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  edition: editionSchema,
  name: z.string().trim().min(1, "El personaje necesita un nombre").max(80),
  classes: z.array(characterClassSchema).min(1), // lista: permite multiclase
  species: z.string().trim().default(""),
  background: z.string().trim().default(""),
  alignment: z.string().trim().default(""),
  xp: z.number().int("Debe ser un número entero").min(0, "La experiencia no puede ser negativa").default(0),
  abilityScores: z.object({
    str: abilityScore,
    dex: abilityScore,
    con: abilityScore,
    int: abilityScore,
    wis: abilityScore,
    cha: abilityScore,
  }),
  proficiencies: proficienciesSchema,
  combat: combatSchema,
  notes: z.object({
    appearance: z.string().default(""),
    backstory: z.string().default(""),
    personal: z.string().default(""),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().default(null), // con fecha = está en la papelera
});

export type Edition = z.infer<typeof editionSchema>;
export type Ability = z.infer<typeof abilitySchema>;
export type SkillId = z.infer<typeof skillIdSchema>;
export type ProficiencyLevel = z.infer<typeof proficiencyLevelSchema>;
export type CharacterClass = z.infer<typeof characterClassSchema>;
export type Character = z.infer<typeof characterSchema>;

// Lo mínimo que se pide al crear un personaje nuevo.
export const newCharacterInputSchema = characterSchema.pick({
  edition: true,
  name: true,
  classes: true,
  species: true,
  background: true,
  alignment: true,
});
export type NewCharacterInput = z.input<typeof newCharacterInputSchema>;

export function defaultProficiencies(): Character["proficiencies"] {
  return { saves: [], skills: [] };
}

export function defaultCombat(): Character["combat"] {
  return {
    hpMax: 1,
    hpCurrent: 1,
    hpTemp: 0,
    speed: 30,
    deathSaves: { successes: 0, failures: 0 },
    conditions: [],
    exhaustion: 0,
  };
}

// Nivel total del personaje: la suma de todas sus clases.
export function totalLevel(character: Pick<Character, "classes">): number {
  return character.classes.reduce((sum, characterClass) => sum + characterClass.level, 0);
}