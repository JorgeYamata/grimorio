import { useSyncExternalStore } from "react";
import { claimPlayerSave, listMyPendingSaves, recordPlayerSave } from "../../cloud/playerSavesApi";
import { supabase } from "../../cloud/supabaseClient";
import { getCharacter, updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import { damageAfterSave, damagePhrase, playerSaveSchema, savePassed, type PlayerSave } from "../../models/saves";
import { computeStats } from "../../rules/characterStats";
import type { RollMode } from "../../rules/dice";
import { applyDamage } from "../../rules/core/hitPoints";
import { roll } from "../dice/diceStore";
import { abilityLabels } from "../labels";
import { pushNotice } from "./damageFeed";

// En la app del jugador: salvaciones que pidió el DM ("¡Tira salvación de DES! CD 21").
// Solo se muestran las de personajes que están en este aparato.

export interface SavePrompt {
  save: PlayerSave;
  character: Character;
  bonus: number;
}

let prompts: SavePrompt[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function useSavePrompts(): SavePrompt[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => prompts,
    () => prompts,
  );
}

function removePrompt(id: string) {
  prompts = prompts.filter((prompt) => prompt.save.id !== id);
  emit();
}

async function addPending(save: PlayerSave) {
  if (save.status !== "pending" || !save.character_id) return;
  if (prompts.some((prompt) => prompt.save.id === save.id)) return;
  const character = await getCharacter(save.character_id);
  if (!character || character.deletedAt !== null) return; // la tirará el aparato que tenga al personaje
  const bonus = computeStats(character).saves.find((entry) => entry.ability === save.ability)?.bonus ?? 0;
  prompts = [...prompts, { save, character, bonus }];
  emit();
}

// El jugador toca "Tirar": se tira con su bonificador, se resta el daño y el DM ve el resultado.
export async function rollSavePrompt(id: string, mode: RollMode): Promise<void> {
  const prompt = prompts.find((entry) => entry.save.id === id);
  if (!prompt) return;
  removePrompt(id);
  if (!(await claimPlayerSave(id))) return; // ya la tiró otro aparato

  const { save } = prompt;
  const sign = prompt.bonus >= 0 ? "+" : "";
  const shown = await roll({
    formula: `1d20${sign}${prompt.bonus}`,
    mode,
    label: `Salvación de ${abilityLabels[save.ability].short} CD ${save.dc}${save.label ? ` (${save.label})` : ""}`,
    character: prompt.character,
    online: true,
  });
  if (!shown) return;
  const total = shown.result.total;
  const passed = savePassed(total, save.dc);
  const damage = damageAfterSave(save.amount, save.half_on_save, passed);

  if (damage > 0) {
    const character = (await getCharacter(prompt.character.id)) ?? prompt.character;
    const combat = applyDamage(character.combat, damage);
    await updateCharacter(character.id, { combat });
    pushNotice({
      id: `salvacion-${save.id}`,
      kind: "damage",
      text: `${passed ? "Superaste" : "Fallaste"} la salvación (${total}): ${save.source} te hizo ${damage} de ${damagePhrase(save.damage_type)}${save.label ? ` (${save.label})` : ""}.`,
      characterId: character.id,
      before: {
        hpCurrent: character.combat.hpCurrent,
        hpTemp: character.combat.hpTemp,
        deathSaves: character.combat.deathSaves,
      },
      hpAfter: combat.hpCurrent,
      hpMax: combat.hpMax,
    });
  } else {
    pushNotice({
      id: `salvacion-${save.id}`,
      kind: "info",
      text: `${passed ? "¡Superaste" : "Fallaste"} la salvación (${total} contra CD ${save.dc})${passed && save.amount ? ": no recibes daño" : ""}${passed ? "!" : "."}`,
      characterId: null,
      before: null,
      hpAfter: 0,
      hpMax: 0,
    });
  }
  await recordPlayerSave(id, total, passed, damage);
}

function checkPending(userId: string) {
  listMyPendingSaves(userId)
    .then((pending) => pending.forEach((save) => void addPending(save)))
    .catch(() => undefined); // sin supabase/salvaciones-jugadores.sql: no hay salvaciones
}

export function startSaveFeed(userId: string): () => void {
  if (!supabase) return () => undefined;
  const client = supabase;
  checkPending(userId);

  const channel = client
    .channel(`salvaciones-pedidas:${userId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "table_player_saves", filter: `target_user=eq.${userId}` },
      (payload) => {
        const parsed = playerSaveSchema.safeParse(payload.new);
        if (!parsed.success) return;
        if (parsed.data.status === "pending") void addPending(parsed.data);
        else removePrompt(parsed.data.id); // la cancelaron o la tiró otro aparato
      },
    )
    .subscribe();

  const recheck = () => {
    if (document.visibilityState === "visible" && navigator.onLine) checkPending(userId);
  };
  document.addEventListener("visibilitychange", recheck);
  window.addEventListener("online", recheck);

  return () => {
    document.removeEventListener("visibilitychange", recheck);
    window.removeEventListener("online", recheck);
    void client.removeChannel(channel);
  };
}
