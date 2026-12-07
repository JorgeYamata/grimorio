import type { SupabaseClient } from "@supabase/supabase-js";
import { getCharacter, listCharacters, updateCharacter } from "../db/characterRepository";
import { applyAward, describeAward, parseKnownAwards } from "../models/awards";

// Lado del jugador: recibe lo que dio el DM y mantiene al día qué personajes controla un DM.
// Se ejecuta después de cada sincronización.

export interface ReceivedAward {
  characterName: string;
  text: string; // "+300 XP (Goblins)"
}

export async function receiveAwards(client: SupabaseClient, userId: string): Promise<ReceivedAward[]> {
  await refreshDmLocks(client, userId);

  const { data, error } = await client
    .from("table_awards")
    .select("*")
    .eq("user_id", userId)
    .is("claimed_at", null)
    .order("created_at");
  if (error) throw new Error(`No se pudieron revisar las recompensas: ${error.message}`);

  const received: ReceivedAward[] = [];
  for (const award of parseKnownAwards(data)) {
    const character = await getCharacter(award.character_id);
    if (!character) continue; // el personaje aún no llega a este dispositivo: se recibirá en otro momento

    // Primero se marca como recibida en el servidor. Si otro dispositivo ya la recibió, no se suma otra vez.
    const { data: claimed, error: claimError } = await client.rpc("claim_award", { p_award: award.id });
    if (claimError) throw new Error(`No se pudo recibir una recompensa: ${claimError.message}`);
    if (!Array.isArray(claimed) || claimed.length === 0) continue;

    await updateCharacter(character.id, applyAward(character, award));
    received.push({
      characterName: character.name,
      text: `${describeAward(award)}${award.note ? ` (${award.note})` : ""}`,
    });
  }
  return received;
}

// Un personaje enlazado a una mesa tiene la XP bloqueada: la controla ese DM.
// Si el jugador se salió o el DM lo sacó, el bloqueo se quita.
async function refreshDmLocks(client: SupabaseClient, userId: string): Promise<void> {
  const [membersResult, tablesResult] = await Promise.all([
    client.from("table_members").select("table_id, character_id").eq("user_id", userId),
    client.from("game_tables").select("*"),
  ]);
  if (membersResult.error || tablesResult.error) return; // sin datos no se cambia nada

  type Lock = { id: string; name: string; levelMode: "xp" | "milestone" };
  const tables = new Map<string, Lock>(
    (tablesResult.data as { id: string; name: string; dm: string; level_mode?: string }[])
      .filter((table) => table.dm !== userId)
      .map((table) => [
        table.id,
        { id: table.id, name: table.name, levelMode: table.level_mode === "milestone" ? "milestone" : "xp" },
      ]),
  );
  const lockByCharacter = new Map<string, Lock>();
  for (const member of membersResult.data as { table_id: string; character_id: string | null }[]) {
    const table = tables.get(member.table_id);
    if (member.character_id && table) lockByCharacter.set(member.character_id, table);
  }

  for (const character of await listCharacters()) {
    const wanted = lockByCharacter.get(character.id) ?? null;
    const current = character.dmTable;
    const changed =
      current?.id !== wanted?.id ||
      current?.name !== wanted?.name ||
      (current?.levelMode ?? "xp") !== wanted?.levelMode;
    if (changed && !(current === null && wanted === null)) {
      await updateCharacter(character.id, { dmTable: wanted });
    }
  }
}
