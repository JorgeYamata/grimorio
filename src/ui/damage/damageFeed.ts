import { useSyncExternalStore } from "react";
import { claimDamage, damageSchema, listPendingDamage, type PendingDamage } from "../../cloud/damageApi";
import { supabase } from "../../cloud/supabaseClient";
import { getCharacter, updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import { applyDamage } from "../../rules/core/hitPoints";

// En la app del jugador: recibe el daño que manda el DM y lo resta de la hoja (PG temporales primero).
// Muestra un aviso con "Deshacer" por si tiene resistencia o fue un error.

export interface DamageNotice {
  id: string;
  text: string;
  characterId: string;
  before: Pick<Character["combat"], "hpCurrent" | "hpTemp" | "deathSaves">;
  hpAfter: number;
  hpMax: number;
}

let notices: DamageNotice[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function useDamageNotices(): DamageNotice[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => notices,
    () => notices,
  );
}

export function dismissNotice(id: string) {
  notices = notices.filter((notice) => notice.id !== id);
  emit();
}

// Regresa los PG a como estaban antes de ese daño.
export async function undoNotice(id: string) {
  const notice = notices.find((entry) => entry.id === id);
  if (!notice) return;
  const character = await getCharacter(notice.characterId);
  if (character) await updateCharacter(character.id, { combat: { ...character.combat, ...notice.before } });
  dismissNotice(id);
}

export function damageText(damage: Pick<PendingDamage, "source" | "amount" | "damage_type" | "label">): string {
  const kind = damage.damage_type ? ` de daño ${damage.damage_type}` : " de daño";
  const how = damage.label ? ` (${damage.label})` : "";
  return `${damage.source} te hizo ${damage.amount}${kind}${how}`;
}

let queue = Promise.resolve();

async function applyOne(damage: PendingDamage) {
  if (!damage.character_id) return;
  const character = await getCharacter(damage.character_id);
  // Si el personaje no está en este aparato (o está en la papelera), lo aplicará el aparato que sí lo tenga.
  if (!character || character.deletedAt !== null) return;
  if (!(await claimDamage(damage.id))) return; // ya lo aplicó otro aparato

  const combat = applyDamage(character.combat, damage.amount);
  await updateCharacter(character.id, { combat });
  notices = [
    ...notices,
    {
      id: damage.id,
      text: `${damageText(damage)}.`,
      characterId: character.id,
      before: {
        hpCurrent: character.combat.hpCurrent,
        hpTemp: character.combat.hpTemp,
        deathSaves: character.combat.deathSaves,
      },
      hpAfter: combat.hpCurrent,
      hpMax: combat.hpMax,
    },
  ].slice(-4);
  emit();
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
  };
}
