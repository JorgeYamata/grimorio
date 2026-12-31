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
  call_link: z.string().nullable().default(null), // existe tras correr supabase/distancia.sql
  initiative_turn: z.string().nullable().default(null), // existe tras correr supabase/iniciativa.sql
  initiative_round: z.number().int().default(0),
  show_hits: z.boolean().default(true), // los jugadores ven si sus ataques impactan (supabase/combate-2.sql)
  active_map: z.string().nullable().default(null), // existe tras correr supabase/mapas.sql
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

// Enlace que abre la app directo en "Unirme" con el código ya puesto: …/grimorio/#/unirse/ABC123
export function inviteLink(code: string, base = `${window.location.origin}${window.location.pathname}`): string {
  return `${base}#/unirse/${normalizeInviteCode(code)}`;
}

export function inviteMessage(tableName: string, code: string, link: string): string {
  return `Únete a mi mesa "${tableName}" en Grimorio: ${link}\n(Si te lo pide, el código es ${formatInviteCode(code)}.)`;
}

// Abre WhatsApp para elegir a quién mandarle el texto.
export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// Enlace de la llamada: cualquier https corto (WhatsApp, Meet, Discord…). Devuelve null si no sirve.
export function cleanCallLink(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed.length === 0 || trimmed.length > 300) return null;
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function callLinkLabel(link: string): string {
  const host = new URL(link).hostname;
  if (host.endsWith("whatsapp.com")) return "WhatsApp";
  if (host === "meet.google.com") return "Google Meet";
  if (host.endsWith("discord.gg") || host.endsWith("discord.com")) return "Discord";
  if (host.endsWith("zoom.us")) return "Zoom";
  return host;
}

// Código de una invitación abierta antes de iniciar sesión: se guarda para escribirlo solo después.
const PENDING_INVITE_KEY = "grimorio.pendingInvite";

export function savePendingInvite(code: string): void {
  try {
    window.localStorage.setItem(PENDING_INVITE_KEY, normalizeInviteCode(code));
  } catch {
    // sin almacenamiento: el jugador escribe el código a mano
  }
}

export function readPendingInvite(): string {
  try {
    const code = window.localStorage.getItem(PENDING_INVITE_KEY) ?? "";
    return isValidInviteCode(code) ? code : "";
  } catch {
    return "";
  }
}

export function clearPendingInvite(): void {
  try {
    window.localStorage.removeItem(PENDING_INVITE_KEY);
  } catch {
    // nada que limpiar
  }
}

// Último nombre que usó el jugador en una mesa, para no escribirlo cada vez.
const TABLE_NAME_KEY = "grimorio.tableName";

export function readTableName(fallback: string): string {
  try {
    return window.localStorage.getItem(TABLE_NAME_KEY) || fallback;
  } catch {
    return fallback;
  }
}

export function saveTableName(name: string): void {
  try {
    window.localStorage.setItem(TABLE_NAME_KEY, name.trim());
  } catch {
    // sin almacenamiento: no pasa nada
  }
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

// Cómo va de salud un personaje, para colorear su barra de PG.
export type HpState = "healthy" | "hurt" | "bloodied" | "down";

export function hpState(current: number, max: number): HpState {
  if (current <= 0) return "down";
  if (max <= 0) return "healthy";
  const ratio = current / max;
  if (ratio <= 0.5) return "bloodied";
  if (ratio < 1) return "hurt";
  return "healthy";
}

export function hpPercent(current: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((current / max) * 100)));
}
