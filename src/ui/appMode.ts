import { useSyncExternalStore } from "react";

// Modo de la app: "player" (tus personajes) o "dm" (tus mesas). Una sola cuenta, dos modos.
// Se guarda en este navegador; cambia el inicio y la barra de navegación.

export type AppMode = "player" | "dm";

const KEY = "grimorio.mode";
const listeners = new Set<() => void>();

export function getAppMode(): AppMode {
  try {
    return window.localStorage.getItem(KEY) === "dm" ? "dm" : "player";
  } catch {
    return "player";
  }
}

export function setAppMode(mode: AppMode) {
  try {
    window.localStorage.setItem(KEY, mode);
  } catch {
    // si no se puede guardar, vale solo mientras la app esté abierta
  }
  listeners.forEach((listener) => listener());
}

export function useAppMode(): AppMode {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getAppMode,
    () => "player" as AppMode,
  );
}
