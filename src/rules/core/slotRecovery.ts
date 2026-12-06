import type { Character } from "../../models/character";
import { resourceKey } from "./classFeatures";

// Rasgos que recuperan o crean espacios de conjuro fuera de los descansos.
// Los espacios solo vuelven con descansos o con estos rasgos (no a mano).

type ClassRef = Pick<Character, "classes">;
type Spellcasting = Character["spellcasting"];

export function classLevelOf(character: ClassRef, classId: string): number {
  return character.classes.find((characterClass) => characterClass.classId === classId)?.level ?? 0;
}

// ---- Recuperación arcana (mago): niveles que sumen hasta la mitad del nivel de mago (redondeando hacia arriba),
// ninguno de nivel 6 o más.
export const arcaneRecoveryBudget = (wizardLevel: number) => Math.ceil(wizardLevel / 2);

export function validateArcaneRecovery(levels: number[], wizardLevel: number, slotsUsed: number[]): string | null {
  if (levels.length === 0) return "Elige al menos un espacio para recuperar.";
  if (levels.some((level) => level >= 6)) return "Recuperación arcana no recupera espacios de nivel 6 o más.";
  const sum = levels.reduce((total, level) => total + level, 0);
  const budget = arcaneRecoveryBudget(wizardLevel);
  if (sum > budget) return `Los niveles suman ${sum}; como máximo puedes recuperar ${budget}.`;
  for (let level = 1; level <= 5; level += 1) {
    const wanted = levels.filter((value) => value === level).length;
    if (wanted > (slotsUsed[level - 1] ?? 0)) return `No tienes tantos espacios de nivel ${level} gastados.`;
  }
  return null;
}

export function recoverSlots(spellcasting: Spellcasting, levels: number[]): Spellcasting {
  const slotsUsed = [...spellcasting.slotsUsed];
  for (const level of levels) slotsUsed[level - 1] = Math.max(0, (slotsUsed[level - 1] ?? 0) - 1);
  return { ...spellcasting, slotsUsed };
}

// ---- Fuente de magia (hechicero): crear espacios con puntos de hechicería y convertir espacios en puntos.
// Coste por nivel de espacio (máximo nivel 5), igual en 2014 y 2024.
export const FONT_OF_MAGIC_COSTS: Record<number, number> = { 1: 2, 2: 3, 3: 5, 4: 6, 5: 7 };
export const SORCERY_POINTS_KEY = resourceKey("sorcerer", "sorceryPoints");

export interface SorceryState {
  max: number; // puntos máximos (nivel de hechicero desde el 2)
  used: number; // puntos gastados
}

// Crear un espacio: recupera un espacio gastado de ese nivel a cambio de puntos.
export function createSlotWithPoints(
  spellcasting: Spellcasting,
  resourcesUsed: Record<string, number>,
  sorcery: SorceryState,
  level: number,
): { spellcasting: Spellcasting; resourcesUsed: Record<string, number> } {
  const cost = FONT_OF_MAGIC_COSTS[level];
  if (cost === undefined) throw new Error("Solo puedes crear espacios de nivel 1 a 5.");
  if (sorcery.max - sorcery.used < cost) throw new Error(`Crear un espacio de nivel ${level} cuesta ${cost} puntos.`);
  if ((spellcasting.slotsUsed[level - 1] ?? 0) === 0) {
    throw new Error(`No tienes espacios de nivel ${level} gastados para recuperar.`);
  }
  return {
    spellcasting: recoverSlots(spellcasting, [level]),
    resourcesUsed: { ...resourcesUsed, [SORCERY_POINTS_KEY]: sorcery.used + cost },
  };
}

// Convertir un espacio en puntos: gastas el espacio y recuperas tantos puntos como su nivel (sin pasar del máximo).
export function convertSlotToPoints(
  spellcasting: Spellcasting,
  resourcesUsed: Record<string, number>,
  sorcery: SorceryState,
  level: number,
  slotTotal: number,
): { spellcasting: Spellcasting; resourcesUsed: Record<string, number> } {
  const used = spellcasting.slotsUsed[level - 1] ?? 0;
  if (used >= slotTotal) throw new Error(`No te quedan espacios de nivel ${level}.`);
  if (sorcery.used === 0) throw new Error("Ya tienes todos tus puntos de hechicería.");
  const slotsUsed = [...spellcasting.slotsUsed];
  slotsUsed[level - 1] = used + 1;
  return {
    spellcasting: { ...spellcasting, slotsUsed },
    resourcesUsed: { ...resourcesUsed, [SORCERY_POINTS_KEY]: Math.max(0, sorcery.used - level) },
  };
}

// ---- Brujo: Astucia mágica (2024) recupera la mitad de los espacios de pacto (redondeando hacia arriba),
// o todos en nivel 20; Maestro sobrenatural (2014) los recupera todos.
export function recoverPactSlots(spellcasting: Spellcasting, amount: number): Spellcasting {
  return { ...spellcasting, pactSlotsUsed: Math.max(0, spellcasting.pactSlotsUsed - amount) };
}

export const magicalCunningAmount = (pactCount: number, warlockLevel: number) =>
  warlockLevel >= 20 ? pactCount : Math.ceil(pactCount / 2);
