import { useSyncExternalStore } from "react";
import type { Character } from "../../models/character";
import type { PlayerSave } from "../../models/saves";

// Salvaciones que el jugador debe tirar ya (aparecen encima de todo, una a la vez):
// las que pide el DM y las de concentración al recibir daño.

export type SavePrompt =
  | { kind: "dm"; id: string; save: PlayerSave; character: Character; bonus: number }
  | {
      kind: "concentration";
      id: string;
      character: Character;
      bonus: number;
      dc: number;
      damage: number;
      spellId: string;
      spellName: string;
    };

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

export function findPrompt(id: string): SavePrompt | undefined {
  return prompts.find((prompt) => prompt.id === id);
}

export function addPrompt(prompt: SavePrompt) {
  if (prompts.some((entry) => entry.id === prompt.id)) return;
  prompts = [...prompts, prompt];
  emit();
}

export function removePrompt(id: string) {
  prompts = prompts.filter((prompt) => prompt.id !== id);
  emit();
}
