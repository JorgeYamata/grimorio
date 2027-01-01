import type { Character } from "../models/character";
import {
  gameTableSchema,
  normalizeInviteCode,
  tableMemberSchema,
  type GameTable,
  type TableEdition,
  type TableMember,
} from "../models/gameTable";
import { migrateCharacter } from "../models/migrations";
import { removeTableMapFiles } from "./mapFiles";
import { supabase } from "./supabaseClient";

// Todo lo de mesas necesita internet y una sesión iniciada.

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

function fail(action: string, message: string): never {
  // Los mensajes de las funciones SQL ya vienen en español (p. ej. "No existe una mesa con ese código.").
  const spanish = /[áéíóúñ¿]|mesa|DM|código|sesión/i.test(message);
  throw new Error(spanish ? message : `No se pudo ${action}: ${message}`);
}

export async function createGameTable(name: string, edition: TableEdition, dmName: string): Promise<GameTable> {
  const { data, error } = await client().rpc("create_game_table", {
    p_name: name,
    p_edition: edition,
    p_dm_name: dmName,
  });
  if (error) fail("crear la mesa", error.message);
  return gameTableSchema.parse(data);
}

export async function joinGameTable(code: string, displayName: string): Promise<string> {
  const { data, error } = await client().rpc("join_game_table", {
    p_code: normalizeInviteCode(code),
    p_display_name: displayName,
  });
  if (error) fail("unirte a la mesa", error.message);
  return String(data);
}

export interface TablePreview {
  id: string;
  name: string;
  dmName: string;
  edition: TableEdition;
  isDm: boolean;
  isMember: boolean;
}

// A qué mesa invita un código (requiere supabase/distancia.sql). null si el código no existe.
export async function peekGameTable(code: string): Promise<TablePreview | null> {
  const { data, error } = await client().rpc("peek_game_table", { p_code: normalizeInviteCode(code) });
  if (error) fail("revisar la invitación", error.message);
  const row = (data as Record<string, unknown>[] | null)?.[0];
  if (!row) return null;
  return {
    id: String(row.id),
    name: String(row.name),
    dmName: String(row.dm_name),
    edition: gameTableSchema.shape.edition.parse(row.edition),
    isDm: row.is_dm === true,
    isMember: row.is_member === true,
  };
}

export interface MyTables {
  asDm: GameTable[];
  asPlayer: GameTable[];
}

export async function listMyTables(userId: string): Promise<MyTables> {
  // Las reglas del servidor ya filtran: solo llegan mesas donde eres DM o jugador.
  const { data, error } = await client().from("game_tables").select("*").order("created_at");
  if (error) fail("cargar tus mesas", error.message);
  const tables = gameTableSchema.array().parse(data);
  return {
    asDm: tables.filter((table) => table.dm === userId),
    asPlayer: tables.filter((table) => table.dm !== userId),
  };
}

export interface TableDetails {
  table: GameTable;
  members: TableMember[];
}

export async function getTableDetails(tableId: string): Promise<TableDetails | null> {
  const [tableResult, membersResult] = await Promise.all([
    client().from("game_tables").select("*").eq("id", tableId).maybeSingle(),
    client().from("table_members").select("*").eq("table_id", tableId).order("joined_at"),
  ]);
  if (tableResult.error) fail("cargar la mesa", tableResult.error.message);
  if (membersResult.error) fail("cargar los jugadores", membersResult.error.message);
  if (!tableResult.data) return null; // no existe o ya no tienes acceso
  return {
    table: gameTableSchema.parse(tableResult.data),
    members: tableMemberSchema.array().parse(membersResult.data),
  };
}

// Personajes enlazados a la mesa (solo el DM puede leerlos; las reglas del servidor lo garantizan).
export async function getLinkedCharacters(members: TableMember[]): Promise<Map<string, Character>> {
  const linked = members.filter((member) => member.character_id);
  const result = new Map<string, Character>();
  if (linked.length === 0) return result;

  const { data, error } = await client()
    .from("characters")
    .select("owner, id, data")
    .in(
      "id",
      linked.map((member) => member.character_id!),
    );
  if (error) fail("cargar los personajes", error.message);

  for (const row of data as { owner: string; id: string; data: unknown }[]) {
    const member = linked.find((entry) => entry.user_id === row.owner && entry.character_id === row.id);
    if (!member) continue;
    try {
      result.set(member.user_id, migrateCharacter(row.data));
    } catch {
      // Un personaje dañado no impide ver a los demás.
    }
  }
  return result;
}

// Mesa donde este personaje está enlazado (la más reciente), o null.
export async function findLinkedTable(userId: string, characterId: string): Promise<GameTable | null> {
  const { data, error } = await client()
    .from("table_members")
    .select("table_id")
    .eq("user_id", userId)
    .eq("character_id", characterId)
    .order("joined_at", { ascending: false })
    .limit(1);
  if (error) fail("buscar la mesa del personaje", error.message);
  const tableId = (data as { table_id: string }[])[0]?.table_id;
  if (!tableId) return null;
  const table = await client().from("game_tables").select("*").eq("id", tableId).maybeSingle();
  if (table.error) fail("cargar la mesa", table.error.message);
  return table.data ? gameTableSchema.parse(table.data) : null;
}

export async function linkCharacter(tableId: string, userId: string, characterId: string | null): Promise<void> {
  const { error } = await client()
    .from("table_members")
    .update({ character_id: characterId })
    .eq("table_id", tableId)
    .eq("user_id", userId);
  if (error) fail("enlazar el personaje", error.message);
}

export async function removeMember(tableId: string, userId: string): Promise<void> {
  const { error } = await client().from("table_members").delete().eq("table_id", tableId).eq("user_id", userId);
  if (error) fail("quitar al jugador", error.message);
}

export async function regenerateInviteCode(tableId: string): Promise<string> {
  const { data, error } = await client().rpc("regenerate_invite_code", { p_table: tableId });
  if (error) fail("cambiar el código", error.message);
  return String(data);
}

export async function renameGameTable(tableId: string, name: string): Promise<void> {
  const { error } = await client().from("game_tables").update({ name }).eq("id", tableId);
  if (error) fail("renombrar la mesa", error.message);
}

// Forma de subir de nivel de la mesa (solo el DM; requiere supabase/dm-mejoras.sql).
export async function setTableLevelMode(tableId: string, levelMode: "xp" | "milestone"): Promise<void> {
  const { error } = await client().from("game_tables").update({ level_mode: levelMode }).eq("id", tableId);
  if (error) fail("cambiar la forma de subir de nivel", error.message);
}

// Enlace de la videollamada (solo el DM; requiere supabase/distancia.sql). null lo quita.
export async function setTableCallLink(tableId: string, link: string | null): Promise<void> {
  const { error } = await client().from("game_tables").update({ call_link: link }).eq("id", tableId);
  if (error) fail("guardar el enlace de la llamada", error.message);
}

export async function deleteGameTable(tableId: string): Promise<void> {
  // Primero las imágenes de sus mapas; si eso falla no se detiene (la mesa se borra igual).
  await removeTableMapFiles(tableId).catch(() => undefined);
  const { error } = await client().from("game_tables").delete().eq("id", tableId);
  if (error) fail("borrar la mesa", error.message);
}
