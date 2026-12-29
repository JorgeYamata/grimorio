import type { CustomSubclass } from "../models/subclass";
import type { CustomFeat } from "../models/customFeat";

// Contenido del jugador que los cálculos de la hoja necesitan leer al momento (sus subclases de paquetes,
// compartidas en la mesa o creadas en el asistente). AppLayout lo mantiene al día desde la base local;
// así computeStats, los descansos y los PG lo usan sin que cada pantalla tenga que cargarlo.
let customSubclasses: CustomSubclass[] = [];
let loaded = false;

export function setCustomSubclasses(list: CustomSubclass[]): void {
  customSubclasses = list;
  loaded = true;
}

// ¿Ya se cargaron? Mientras no, los PG no se ajustan (si se ajustaran sin las subclases, un rasgo de
// "PG por nivel" se restaría y se volvería a sumar después, y los PG actuales saldrían perdiendo).
export function customContentLoaded(): boolean {
  return loaded;
}

export function getCustomSubclasses(): CustomSubclass[] {
  return customSubclasses;
}

// Dotes de los paquetes (tuyos y de la mesa): salen en el catálogo de dotes junto a las del SRD.
let customFeats: CustomFeat[] = [];

export function setCustomFeats(list: CustomFeat[]): void {
  customFeats = list;
}

export function getCustomFeats(): CustomFeat[] {
  return customFeats;
}
