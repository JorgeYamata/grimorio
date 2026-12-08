import { useSyncExternalStore } from "react";

// Interruptor de los dados 3D (Ajustes). Se guarda en este navegador.
// Por defecto encendidos, salvo que el sistema pida reducir animaciones.

const KEY = "grimorio.dice3d";
const listeners = new Set<() => void>();

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function isDice3dEnabled(): boolean {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved !== null) return saved === "on";
  } catch {
    // almacenamiento no disponible: se usa el valor por defecto
  }
  return !prefersReducedMotion();
}

export function setDice3dEnabled(enabled: boolean) {
  try {
    window.localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {
    // si no se puede guardar, vale solo mientras la app esté abierta
  }
  listeners.forEach((listener) => listener());
}

export function useDice3dEnabled(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isDice3dEnabled,
    () => false,
  );
}
