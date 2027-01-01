import { claimDamage, damageSchema, listPendingDamage, type PendingDamage } from "../../cloud/damageApi";
import { supabase } from "../../cloud/supabaseClient";
import { getCharacter, updateCharacter } from "../../db/characterRepository";
import { damagePhrase, saveRequestSchema, saveSummary } from "../../models/saves";
import { applyDamage, applyHealing } from "../../rules/core/hitPoints";
import { damageAfterResistance } from "../../rules/core/martial";
import { conditionLabels } from "../labels";
import { afterCondition, afterDamage } from "./concentration";
import { pushNotice } from "./notices";

// En la app del jugador: recibe el daño (o curación, o estado) que manda el DM y lo aplica a la hoja
// (PG temporales primero). Muestra un aviso con "Deshacer" por si tiene resistencia o fue un error.

export { dismissNotice, pushNotice, undoNotice, useDamageNotices, type DamageNotice } from "./notices";

export function damageText(
  damage: Pick<PendingDamage, "source" | "amount" | "damage_type" | "label"> & { kind?: PendingDamage["kind"] },
): string {
  const how = damage.label ? ` (${damage.label})` : "";
  if (damage.kind === "healing") return `${damage.source} te curó ${damage.amount} PG${how}`;
  return `${damage.source} te hizo ${damage.amount} de ${damagePhrase(damage.damage_type)}${how}`;
}

let queue = Promise.resolve();

function conditionName(condition: string | null): string {
  return (conditionLabels[condition as keyof typeof conditionLabels] ?? condition ?? "un estado").toLowerCase();
}

async function applyOne(damage: PendingDamage) {
  if (!damage.character_id) return;
  const character = await getCharacter(damage.character_id);
  // Si el personaje no está en este aparato (o está en la papelera), lo aplicará el aparato que sí lo tenga.
  if (!character || character.deletedAt !== null) return;
  if (!(await claimDamage(damage.id))) return; // ya lo aplicó otro aparato

  if (damage.kind === "condition_add" || damage.kind === "condition_remove") {
    const add = damage.kind === "condition_add";
    const condition = damage.condition ?? "";
    const current = character.combat.conditions;
    const conditions = add
      ? current.includes(condition)
        ? current
        : [...current, condition]
      : current.filter((entry) => entry !== condition);
    await updateCharacter(character.id, { combat: { ...character.combat, conditions } });
    pushNotice({
      id: damage.id,
      kind: "info",
      text: add
        ? `${damage.source}: quedas ${conditionName(condition)}.`
        : `${damage.source}: ya no estás ${conditionName(condition)}.`,
      characterId: character.id,
      before: null,
      hpAfter: 0,
      hpMax: 0,
      undo: { conditions: current },
    });
    if (add) await afterCondition(character, condition);
    return;
  }

  const healing = damage.kind === "healing";
  // Resistencias que la hoja conoce (p. ej. la Furia del bárbaro); el aviso dice cuánto se recibió.
  const resisted = healing ? null : damageAfterResistance(character, damage.amount, damage.damage_type);
  const amount = resisted?.amount ?? damage.amount;
  // Un golpe crítico estando a 0 PG cuenta como dos salvaciones contra la muerte falladas.
  const critical = /crítico/i.test(`${damage.label ?? ""} ${damage.source ?? ""}`);
  const combat = healing ? applyHealing(character.combat, amount) : applyDamage(character.combat, amount, { critical });
  await updateCharacter(character.id, { combat });
  pushNotice({
    id: damage.id,
    kind: healing ? "healing" : "damage",
    text: `${damageText(damage)}${resisted?.reason ? `; recibes ${amount} por ${resisted.reason}` : ""}.`,
    characterId: character.id,
    before: {
      hpCurrent: character.combat.hpCurrent,
      hpTemp: character.combat.hpTemp,
      deathSaves: character.combat.deathSaves,
    },
    hpAfter: combat.hpCurrent,
    hpMax: combat.hpMax,
  });
  if (!healing) await afterDamage(character, amount, combat.hpCurrent);
}

function enqueue(damage: PendingDamage) {
  queue = queue.then(() => applyOne(damage)).catch(() => undefined);
}

function checkPending(userId: string) {
  listPendingDamage(userId)
    .then((pending) => pending.forEach(enqueue))
    .catch(() => undefined); // sin supabase/danio.sql: no hay daño que recibir
}

// Arranca con la sesión: aplica lo pendiente y escucha lo nuevo. Devuelve cómo detenerlo.
export function startDamageFeed(userId: string): () => void {
  if (!supabase) return () => undefined;
  const client = supabase;
  checkPending(userId);

  const channel = client
    .channel(`danio:${userId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "table_damage", filter: `target_user=eq.${userId}` },
      (payload) => {
        const parsed = damageSchema.safeParse(payload.new);
        if (parsed.success) enqueue(parsed.data);
      },
    )
    .subscribe();

  // Resultados de las salvaciones que le pedí al DM (solo quién pasó y quién no).
  const saves = client
    .channel(`mis-salvaciones:${userId}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "table_save_requests", filter: `caster_user=eq.${userId}` },
      (payload) => {
        const parsed = saveRequestSchema.safeParse(payload.new);
        if (!parsed.success || parsed.data.status !== "resolved") return;
        pushNotice({
          id: parsed.data.id,
          kind: "info",
          text: saveSummary(parsed.data),
          characterId: null,
          before: null,
          hpAfter: 0,
          hpMax: 0,
        });
      },
    )
    .subscribe();

  // Al volver a la app (o recuperar internet) revisa si llegó algo mientras tanto.
  const recheck = () => {
    if (document.visibilityState === "visible" && navigator.onLine) checkPending(userId);
  };
  document.addEventListener("visibilitychange", recheck);
  window.addEventListener("online", recheck);

  return () => {
    document.removeEventListener("visibilitychange", recheck);
    window.removeEventListener("online", recheck);
    void client.removeChannel(channel);
    void client.removeChannel(saves);
  };
}
