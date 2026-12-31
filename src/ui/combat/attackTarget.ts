import { useSyncExternalStore } from "react";
import { playerDamageEnemy } from "../../cloud/initiativeApi";
import { attackOutcome, type AttackOutcome } from "../../models/targeting";
import type { ShownRoll } from "../../models/tableRoll";

// A quién ataca el jugador en el combate de su mesa, y qué pasó con su último ataque.
// La CA de la criatura se usa solo aquí para decidir si impacta: nunca se muestra al jugador.

export interface TargetOption {
  id: string; // la entrada de la iniciativa
  name: string; // "Goblin 2"
  ac: number | null; // null: no es del bestiario (el DM decide)
}

interface LastAttack {
  rollId: string;
  outcome: AttackOutcome;
  targetId: string;
  targetName: string;
}

interface PendingDamage {
  rollId: string;
  amount: number;
  label: string;
  targetId: string;
  targetName: string;
  critical: boolean; // el ataque fue crítico
  criticalRoll: boolean; // y se tiró con el botón de crítico
}

export interface AttackTargetState {
  characterId: string | null;
  options: TargetOption[];
  targetId: string | null;
  last: LastAttack | null;
  pending: PendingDamage | null;
  applied: { rollId: string; text: string } | null;
}

let state: AttackTargetState = {
  characterId: null,
  options: [],
  targetId: null,
  last: null,
  pending: null,
  applied: null,
};
const listeners = new Set<() => void>();

function setState(changes: Partial<AttackTargetState>) {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
}

export function useAttackTarget(): AttackTargetState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

export const getAttackTargetState = (): AttackTargetState => state;

// Las criaturas del combate (las pone el panel de combate de la hoja).
export function setTargetOptions(characterId: string, options: TargetOption[]) {
  const sameCharacter = state.characterId === characterId;
  const keep = sameCharacter && options.some((option) => option.id === state.targetId);
  const unchanged =
    sameCharacter &&
    keep &&
    options.length === state.options.length &&
    options.every(
      (option, index) =>
        option.id === state.options[index].id &&
        option.name === state.options[index].name &&
        option.ac === state.options[index].ac,
    );
  if (unchanged) return;
  setState({
    characterId,
    options,
    targetId: keep ? state.targetId : null,
    last: sameCharacter ? state.last : null,
    pending: sameCharacter ? state.pending : null,
  });
}

export function selectTarget(targetId: string | null) {
  setState({ targetId, last: null, pending: null, applied: null });
}

function currentTarget(characterId: string): TargetOption | null {
  if (state.characterId !== characterId || !state.targetId) return null;
  return state.options.find((option) => option.id === state.targetId) ?? null;
}

// "→ Goblin 2" para la etiqueta de la tirada: así el DM ve a quién atacas.
export function targetSuffix(characterId: string): string {
  const target = currentTarget(characterId);
  return target ? ` → ${target.name}` : "";
}

// Después de una tirada de ataque de la hoja.
export function noteAttackRoll(characterId: string, shown: ShownRoll) {
  const target = currentTarget(characterId);
  if (!target) return;
  const outcome = attackOutcome(shown.result.total, shown.result.natural, target.ac, shown.critOn ?? 20);
  setState({
    last: { rollId: shown.id, outcome, targetId: target.id, targetName: target.name },
    pending: null,
    applied: null,
  });
}

// Después de una tirada de daño: si el último ataque impactó, ofrece aplicarlo a la criatura.
export function noteDamageRoll(characterId: string, shown: ShownRoll, criticalRoll: boolean) {
  const last = state.last;
  if (state.characterId !== characterId || !last || last.targetId !== state.targetId) return;
  if (last.outcome === "miss" || last.outcome === "fumble") return;
  setState({
    pending: {
      rollId: shown.id,
      amount: shown.result.total,
      label: shown.label.replace(/^(Daño|Crítico) de /, ""),
      targetId: last.targetId,
      targetName: last.targetName,
      critical: last.outcome === "critical",
      criticalRoll,
    },
    applied: null,
  });
}

export function dismissPending() {
  setState({ pending: null });
}

export async function applyPendingDamage(attackerName: string): Promise<void> {
  const pending = state.pending;
  if (!pending) return;
  await playerDamageEnemy(pending.targetId, Math.max(0, pending.amount), pending.label, attackerName);
  setState({
    pending: null,
    applied: { rollId: pending.rollId, text: `Le hiciste ${pending.amount} de daño a ${pending.targetName}.` },
  });
}
