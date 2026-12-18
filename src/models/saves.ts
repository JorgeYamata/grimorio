import { z } from "zod";
import type { Ability } from "./character";

// Salvación que un jugador le pide al DM para sus criaturas (tabla table_save_requests).

export const saveTargetSchema = z.object({ entry_id: z.string(), name: z.string() });
export const saveResultSchema = z.object({ name: z.string(), total: z.number().int(), passed: z.boolean() });

export const saveRequestSchema = z.object({
  id: z.string(),
  table_id: z.string(),
  caster_user: z.string(),
  caster_name: z.string(),
  spell_name: z.string(),
  ability: z.enum(["str", "dex", "con", "int", "wis", "cha"]),
  dc: z.number().int(),
  amount: z.number().int().nullable(),
  damage_type: z.string().nullable(),
  half_on_save: z.boolean(),
  targets: saveTargetSchema.array(),
  status: z.enum(["pending", "resolved", "cancelled"]),
  results: saveResultSchema.array().nullable(),
  created_at: z.string(),
  resolved_at: z.string().nullable(),
});
export type SaveRequest = z.infer<typeof saveRequestSchema>;
export type SaveResult = z.infer<typeof saveResultSchema>;

// Daño que recibe una criatura según su salvación.
export function damageAfterSave(amount: number | null, halfOnSave: boolean, passed: boolean): number {
  if (!amount) return 0;
  if (!passed) return amount;
  return halfOnSave ? Math.floor(amount / 2) : 0;
}

export function savePassed(total: number, dc: number): boolean {
  return total >= dc; // en las salvaciones el 20 y el 1 naturales no son automáticos
}

const ABILITY_WORDS: Record<string, Ability> = {
  fue: "str",
  des: "dex",
  con: "con",
  int: "int",
  sab: "wis",
  car: "cha",
};

// "Des +6, Con +11, Sab +10" → { dex: 6, con: 11, wis: 10 }
export function parseSaveBonuses(text: string | undefined): Partial<Record<Ability, number>> {
  const result: Partial<Record<Ability, number>> = {};
  for (const match of (text ?? "").matchAll(/(Fue|Des|Con|Int|Sab|Car)[a-zé]*\.?\s*([+−-]\s*\d+)/gi)) {
    const ability = ABILITY_WORDS[match[1].toLowerCase()];
    result[ability] = Number(match[2].replace(/\s/g, "").replace("−", "-"));
  }
  return result;
}

// Resumen que ve el jugador: quién pasó y quién no, sin PG.
export function saveSummary(request: Pick<SaveRequest, "spell_name" | "results">): string {
  const results = request.results ?? [];
  const failed = results.filter((result) => !result.passed).map((result) => result.name);
  const passed = results.filter((result) => result.passed).map((result) => result.name);
  const parts = [
    failed.length ? `fallaron ${failed.join(", ")}` : "",
    passed.length ? `superaron la salvación ${passed.join(", ")}` : "",
  ].filter(Boolean);
  return `${request.spell_name}: ${parts.join("; ") || "sin resultados"}.`;
}

// "daño de fuego" pero "daño cortante": los tipos que son sustantivos llevan "de".
const NOUN_TYPES = new Set(["ácido", "frío", "fuego", "fuerza", "relámpago", "trueno", "veneno"]);

export function damagePhrase(type: string | null | undefined): string {
  if (!type) return "daño";
  return NOUN_TYPES.has(type.toLowerCase()) ? `daño de ${type}` : `daño ${type}`;
}

// ---------- Salvaciones que el DM pide a los jugadores (tabla table_player_saves) ----------

export const playerSaveSchema = z.object({
  id: z.string(),
  table_id: z.string(),
  target_user: z.string(),
  character_id: z.string().nullable(),
  source: z.string(),
  label: z.string(),
  ability: z.enum(["str", "dex", "con", "int", "wis", "cha"]),
  dc: z.number().int(),
  amount: z.number().int().nullable(),
  damage_type: z.string().nullable(),
  half_on_save: z.boolean(),
  status: z.enum(["pending", "rolled", "cancelled"]),
  total: z.number().int().nullable(),
  passed: z.boolean().nullable(),
  damage_taken: z.number().int().nullable(),
  created_at: z.string(),
  rolled_at: z.string().nullable(),
});
export type PlayerSave = z.infer<typeof playerSaveSchema>;

const ABILITY_NAMES: Record<string, Ability> = {
  fuerza: "str",
  destreza: "dex",
  constitución: "con",
  inteligencia: "int",
  sabiduría: "wis",
  carisma: "cha",
};

export interface ActionSave {
  ability: Ability;
  dc: number;
  halfOnSave: boolean;
}

// "…tirada de salvación de Destreza con CD 21; sufrirán 63 (18d6) de daño de fuego si la fallan o la mitad…"
export function parseActionSave(text: string): ActionSave | null {
  const match = /salvación de (Fuerza|Destreza|Constitución|Inteligencia|Sabiduría|Carisma)(?: con)? CD (\d+)/i.exec(
    text,
  );
  if (!match) return null;
  return {
    ability: ABILITY_NAMES[match[1].toLowerCase()],
    dc: Number(match[2]),
    halfOnSave: /la mitad/i.test(text),
  };
}
