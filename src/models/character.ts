import { z } from "zod";

// Versión del formato de datos. Si algún día cambia la forma del personaje,
// sube este número y se agrega una migración para convertir los personajes viejos.
export const CURRENT_SCHEMA_VERSION = 1;

export const editionSchema = z.enum(["2014", "2024"]);
export const abilitySchema = z.enum(["str", "dex", "con", "int", "wis", "cha"]);

const abilityScore = z.number().int("Debe ser un número entero").min(1, "El mínimo es 1").max(30, "El máximo es 30");


export const characterClassSchema = z.object({
  name: z.string().trim().min(1, "La clase necesita un nombre"),
  subclass: z.string().trim().default(""),
  level: z.number().int().min(1, "El nivel debe ser 1 o mayor"), // sin máximo: reglas de la casa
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

// Nivel total del personaje: la suma de todas sus clases.
export function totalLevel(character: Pick<Character, "classes">): number {
  return character.classes.reduce((sum, characterClass) => sum + characterClass.level, 0);
}