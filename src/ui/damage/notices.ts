import { useSyncExternalStore } from "react";
import { getCharacter, updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";

// Avisos que aparecen abajo (daño recibido, estados, concentración), con "Deshacer" cuando se puede.

type Combat = Character["combat"];

export interface DamageNotice {
  id: string;
  kind: "damage" | "healing" | "info"; // info: resultados y cambios sin PG
  text: string;
  characterId: string | null;
  before: Pick<Combat, "hpCurrent" | "hpTemp" | "deathSaves"> | null; // PG antes del daño (muestra "PG 30 → 12")
  hpAfter: number;
  hpMax: number;
  // Otras cosas que "Deshacer" regresa: estados de la hoja o la concentración.
  undo?: { conditions?: string[]; concentration?: string | null };
}

let notices: DamageNotice[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function pushNotice(notice: DamageNotice) {
  notices = [...notices.filter((entry) => entry.id !== notice.id), notice].slice(-4);
  emit();
}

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

export function canUndo(notice: DamageNotice): boolean {
  return Boolean(notice.characterId && (notice.before || notice.undo));
}

// Regresa la hoja a como estaba antes de ese aviso.
export async function undoNotice(id: string) {
  const notice = notices.find((entry) => entry.id === id);
  if (!notice?.characterId || !canUndo(notice)) return;
  const character = await getCharacter(notice.characterId);
  if (character) {
    const combat = {
      ...character.combat,
      ...(notice.before ?? {}),
      ...(notice.undo?.conditions ? { conditions: notice.undo.conditions } : {}),
    };
    const spellcasting =
      notice.undo && "concentration" in notice.undo
        ? { ...character.spellcasting, concentration: notice.undo.concentration ?? null }
        : character.spellcasting;
    await updateCharacter(character.id, { combat, spellcasting });
  }
  dismissNotice(id);
}
