import { z } from "zod";
import type { Ability, Edition } from "./character";
import type { ConditionId } from "../rules/core/conditions";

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
  condition: z.string().nullable().default(null), // existe tras correr supabase/estados-y-xp.sql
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
  condition: ConditionId | null; // "o quedará asustado"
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
    condition: conditionFromText(text),
  };
}

// ---------- Concentración ----------

// CD para mantener la concentración al recibir daño: 10 o la mitad del daño, lo que sea mayor (2024: máximo 30).
export function concentrationDc(damage: number, edition: Edition): number {
  const dc = Math.max(10, Math.floor(damage / 2));
  return edition === "2024" ? Math.min(30, dc) : dc;
}

// Estados que dejan incapacitado (y por eso rompen la concentración).
const INCAPACITATING = new Set<string>(["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"]);

export function breaksConcentration(condition: string): boolean {
  return INCAPACITATING.has(condition);
}

// ---------- Estados en el texto de una acción ----------

// Raíces en español: "queda envenenado/envenenada", "derribado", "aturdida"…
const CONDITION_STEMS: [RegExp, ConditionId][] = [
  [/\bcegad[oa]s?\b/i, "blinded"],
  [/\bhechizad[oa]s?\b/i, "charmed"],
  [/\bensordecid[oa]s?\b/i, "deafened"],
  [/\basustad[oa]s?\b/i, "frightened"],
  [/\bagarrad[oa]s?\b/i, "grappled"],
  [/\bincapacitad[oa]s?\b/i, "incapacitated"],
  [/\bparalizad[oa]s?\b/i, "paralyzed"],
  [/\bpetrificad[oa]s?\b/i, "petrified"],
  [/\benvenenad[oa]s?\b/i, "poisoned"],
  [/\bderribad[oa]s?\b/i, "prone"],
  [/\bapresad[oa]s?\b/i, "restrained"],
  [/\baturdid[oa]s?\b/i, "stunned"],
  [/\binconscientes?\b/i, "unconscious"],
];

// El primer estado que menciona la acción (el DM puede cambiarlo antes de pedir la salvación).
export function conditionFromText(text: string): ConditionId | null {
  let best: { index: number; id: ConditionId } | null = null;
  for (const [pattern, id] of CONDITION_STEMS) {
    const match = pattern.exec(text);
    if (match && (!best || match.index < best.index)) best = { index: match.index, id };
  }
  return best?.id ?? null;
}
