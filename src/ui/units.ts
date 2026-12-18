import { useSyncExternalStore } from "react";

// Unidades de distancia elegidas en Ajustes (pies o metros). Se guarda en este navegador.
// Los datos se guardan siempre en pies (velocidad) o tal como vienen escritos (textos);
// solo cambia lo que se muestra. Equivalencia de los libros en español: 1,5 m = 5 pies.

export type DistanceUnits = "ft" | "m";

const KEY = "grimorio.units";
const listeners = new Set<() => void>();

export function getDistanceUnits(): DistanceUnits {
  try {
    return window.localStorage.getItem(KEY) === "m" ? "m" : "ft";
  } catch {
    return "ft";
  }
}

export function setDistanceUnits(units: DistanceUnits) {
  try {
    window.localStorage.setItem(KEY, units);
  } catch {
    // si no se puede guardar, vale solo mientras la app esté abierta
  }
  listeners.forEach((listener) => listener());
}

export function useDistanceUnits(): DistanceUnits {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getDistanceUnits,
    () => "ft" as DistanceUnits,
  );
}

// "1,5" → 1.5
function parseNumber(text: string): number {
  return Number(text.replace(/\./g, "").replace(",", "."));
}

// 1.5 → "1,5"; 9 → "9"
function formatNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded).replace(".", ",");
}

const plural = (value: number, one: string, many: string) => (value === 1 ? one : many);

export function feetToMeters(feet: number): number {
  return Math.round(feet * 0.3 * 100) / 100;
}

// Metros a pies, redondeado a múltiplos de 5 como en las reglas.
export function metersToFeet(meters: number): number {
  return Math.round(meters / 1.5) * 5;
}

// Velocidad guardada en pies → "30 pies" o "9 m".
export function formatSpeed(feet: number, units: DistanceUnits): string {
  return units === "m" ? `${formatNumber(feetToMeters(feet))} m` : `${feet} ${plural(feet, "pie", "pies")}`;
}

const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`;

function metricToImperial(text: string): string {
  return (
    text
      .replace(/(\d+) m de movimiento por cada metro/g, (_, n: string) => `${n} pies de movimiento por cada pie`)
      // Alcances de armas a distancia: "24/96 m" → "80/320 pies"
      .replace(new RegExp(`${NUMBER}/${NUMBER} m\\b`, "g"), (_, a: string, b: string) => {
        return `${metersToFeet(parseNumber(a))}/${metersToFeet(parseNumber(b))} pies`;
      })
      .replace(new RegExp(`${NUMBER} m³`, "g"), (_, n: string) => {
        const feet = Math.max(1, Math.round(parseNumber(n) / 0.03));
        return `${feet} ${plural(feet, "pie cúbico", "pies cúbicos")}`;
      })
      .replace(new RegExp(`${NUMBER} km\\b`, "g"), (_, n: string) => {
        const miles = Math.round((parseNumber(n) / 1.5) * 100) / 100;
        return `${formatNumber(miles)} ${plural(miles, "milla", "millas")}`;
      })
      .replace(new RegExp(`${NUMBER} cm\\b`, "g"), (_, n: string) => {
        const cm = parseNumber(n);
        if (cm >= 30 && cm % 30 === 0) {
          const feet = cm / 30;
          return `${feet} ${plural(feet, "pie", "pies")}`;
        }
        const inches = Math.max(1, Math.round(cm / 2.5));
        return `${inches} ${plural(inches, "pulgada", "pulgadas")}`;
      })
      .replace(new RegExp(`${NUMBER} (?:m|metros?)\\b(?!³)`, "g"), (_, n: string) => {
        const feet = metersToFeet(parseNumber(n));
        return `${feet} ${plural(feet, "pie", "pies")}`;
      })
  );
}

function imperialToMetric(text: string): string {
  return text
    .replace(new RegExp(`${NUMBER}/${NUMBER} pies\\b`, "g"), (_, a: string, b: string) => {
      return `${formatNumber(feetToMeters(parseNumber(a)))}/${formatNumber(feetToMeters(parseNumber(b)))} m`;
    })
    .replace(new RegExp(`${NUMBER} pies? cúbicos?`, "g"), (_, n: string) => `${formatNumber(parseNumber(n) * 0.03)} m³`)
    .replace(new RegExp(`${NUMBER} millas?\\b`, "g"), (_, n: string) => `${formatNumber(parseNumber(n) * 1.5)} km`)
    .replace(new RegExp(`${NUMBER} pulgadas?\\b`, "g"), (_, n: string) => `${formatNumber(parseNumber(n) * 2.5)} cm`)
    .replace(new RegExp(`${NUMBER} pies?\\b`, "g"), (_, n: string) => {
      const feet = parseNumber(n);
      return feet < 5 ? `${formatNumber(feet * 30)} cm` : `${formatNumber(feetToMeters(feet))} m`;
    });
}

// Cambia las distancias de un texto a las unidades elegidas.
// Sirve en los dos sentidos: los hechizos oficiales vienen en metros y los
// personalizados o de paquetes pueden venir en pies.
export function convertDistances(text: string, units: DistanceUnits): string {
  if (!text) return text;
  return units === "ft" ? metricToImperial(text) : imperialToMetric(text);
}
