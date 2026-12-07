import { z } from "zod";
import { computeStats } from "../rules/characterStats";
import type { Character, Edition } from "./character";

// Mesa de juego: un DM y sus jugadores (las filas vienen de Supabase, ver supabase/mesas.sql).

export const gameTableSchema = z.object({
  id: z.string(),
  name: z.string(),
  edition: z.enum(["2014", "2024", "mixed"]),
  level_mode: z.enum(["xp", "milestone"]).default("xp"), // existe tras correr supabase/dm-mejoras.sql
  dm: z.string(),
  dm_name: z.string(),
  invite_code: z.string(),
  created_at: z.string(),
});
export type GameTable = z.infer<typeof gameTableSchema>;
export type TableEdition = GameTable["edition"];

// ¿Se puede usar un personaje de esta edición en la mesa?
export function editionAllowed(tableEdition: TableEdition, characterEdition: Edition): boolean {
  return tableEdition === "mixed" || tableEdition === characterEdition;
}

export function tableEditionLabel(edition: TableEdition): string {
  return edition === "mixed" ? "2014 y 2024" : edition;
}

export const tableMemberSchema = z.object({
  table_id: z.string(),
  user_id: z.string(),
  display_name: z.string(),
  character_id: z.string().nullable(),
  joined_at: z.string(),
});
export type TableMember = z.infer<typeof tableMemberSchema>;

// Los códigos usan letras y números fáciles de dictar: sin 0, O, 1, I ni L.
export const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

// Limpia lo que escribe el jugador: quita espacios y guiones y pasa a mayúsculas.
export function normalizeInviteCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "");
}

export function isValidInviteCode(code: string): boolean {
  return code.length === 6 && [...code].every((char) => INVITE_ALPHABET.includes(char));
}

// "ABC123" → "ABC-123", más fácil de leer en voz alta.
export function formatInviteCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
}

// Lo que el DM ve de cada personaje en la mesa.
export interface MemberCharacterSummary {
  name: string;
  edition: Edition;
  level: number;
  xp: number;
  hpCurrent: number;
  hpMax: number;
  hpTemp: number;
  armorClass: number;
  passivePerception: number;
  conditions: string[];
  exhaustion: number;
  inspiration: number;
  deleted: boolean; // el jugador lo mandó a la papelera
}

export function summarizeCharacter(character: Character): MemberCharacterSummary {
  const stats = computeStats(character);
  return {
    name: character.name,
    edition: character.edition,
    level: stats.level,
    xp: character.xp,
    hpCurrent: character.combat.hpCurrent,
    hpMax: character.combat.hpMax,
    hpTemp: character.combat.hpTemp,
    armorClass: stats.armorClass.value,
    passivePerception: stats.passivePerception,
    conditions: character.combat.conditions,
    exhaustion: character.combat.exhaustion,
    inspiration: character.inspiration,
    deleted: character.deletedAt !== null,
  };
}
