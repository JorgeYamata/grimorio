import { claimPlayerSave, listMyPendingSaves, recordPlayerSave } from "../../cloud/playerSavesApi";
import { supabase } from "../../cloud/supabaseClient";
import { getCharacter, updateCharacter } from "../../db/characterRepository";
import { damageAfterSave, damagePhrase, playerSaveSchema, savePassed, type PlayerSave } from "../../models/saves";
import { computeStats } from "../../rules/characterStats";
import type { RollMode } from "../../rules/dice";
import { applyDamage } from "../../rules/core/hitPoints";
import { roll } from "../dice/diceStore";
import { abilityLabels, conditionLabels } from "../labels";
import { afterCondition, afterDamage, rollConcentration } from "./concentration";
import { pushNotice } from "./notices";
import { addPrompt, findPrompt, removePrompt } from "./prompts";

// En la app del jugador: salvaciones que pidió el DM ("¡Tira salvación de DES! CD 21").
// Solo se muestran las de personajes que están en este aparato.

export { useSavePrompts, type SavePrompt } from "./prompts";

async function addPending(save: PlayerSave) {
  if (save.status !== "pending" || !save.character_id) return;
  if (findPrompt(save.id)) return;
  const character = await getCharacter(save.character_id);
  if (!character || character.deletedAt !== null) return; // la tirará el aparato que tenga al personaje
  const bonus = computeStats(character).saves.find((entry) => entry.ability === save.ability)?.bonus ?? 0;
  addPrompt({ kind: "dm", id: save.id, save, character, bonus });
}

// El jugador toca "Tirar" (sea la que pidió el DM o la de concentración).
export async function rollSavePrompt(id: string, mode: RollMode): Promise<void> {
  try {
    await (findPrompt(id)?.kind === "concentration" ? rollConcentration(id, mode) : rollDmSave(id, mode));
  } catch (error) {
    // Sin internet o un error del servidor: que el jugador lo vea en vez de que no pase nada.
    pushNotice({
      id: `error-${id}`,
      kind: "info",
      text: `No se pudo completar la salvación: ${error instanceof Error ? error.message : "error desconocido"}.`,
      characterId: null,
      before: null,
      hpAfter: 0,
      hpMax: 0,
    });
  }
}

function conditionName(condition: string): string {
  return (conditionLabels[condition as keyof typeof conditionLabels] ?? condition).toLowerCase();
}

// Se tira con su bonificador, se resta el daño, queda el estado si falló y el DM ve el resultado.
async function rollDmSave(id: string, mode: RollMode): Promise<void> {
  const prompt = findPrompt(id);
  if (prompt?.kind !== "dm") return;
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
  const condition = !passed && save.condition ? save.condition : null;

  const character = (await getCharacter(prompt.character.id)) ?? prompt.character;
  const combat = damage > 0 ? applyDamage(character.combat, damage) : character.combat;
  const conditions =
    condition && !combat.conditions.includes(condition) ? [...combat.conditions, condition] : combat.conditions;
  if (damage > 0 || conditions !== combat.conditions) {
    await updateCharacter(character.id, { combat: { ...combat, conditions } });
  }

  const how = save.label ? ` (${save.label})` : "";
  const left = condition ? ` Quedas ${conditionName(condition)}.` : "";
  pushNotice({
    id: `salvacion-${save.id}`,
    kind: damage > 0 ? "damage" : "info",
    text:
      damage > 0
        ? `${passed ? "Superaste" : "Fallaste"} la salvación (${total}): ${save.source} te hizo ${damage} de ${damagePhrase(save.damage_type)}${how}.${left}`
        : `${passed ? "¡Superaste" : "Fallaste"} la salvación (${total} contra CD ${save.dc})${passed && save.amount ? ": no recibes daño" : ""}${passed ? "!" : "."}${left}`,
    characterId: damage > 0 || condition ? character.id : null,
    before:
      damage > 0
        ? {
            hpCurrent: character.combat.hpCurrent,
            hpTemp: character.combat.hpTemp,
            deathSaves: character.combat.deathSaves,
          }
        : null,
    hpAfter: combat.hpCurrent,
    hpMax: combat.hpMax,
    undo: condition ? { conditions: character.combat.conditions } : undefined,
  });
  await recordPlayerSave(id, total, passed, damage);
  if (damage > 0) await afterDamage(character, damage, combat.hpCurrent);
  if (condition) await afterCondition(character, condition);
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
