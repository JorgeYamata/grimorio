import type { Character, Edition } from "../../models/character";
import { classLevel } from "./classCombat";

// Forma salvaje del druida (SRD): qué bestias puede elegir según su nivel.
// 2014 (Círculo de la tierra): nivel 2 VD 1/4 sin volar ni nadar · 4: VD 1/2 sin volar · 8: VD 1.
// 2024: nivel 2 VD 1/4 sin volar · 4: VD 1/2 sin volar · 8: VD 1. En 2024 ganas PG temporales = nivel de druida.

export interface WildShapeLimits {
  maxCr: number;
  fly: boolean;
  swim: boolean;
}

export function wildShapeLimits(character: Pick<Character, "classes" | "edition">): WildShapeLimits | null {
  const level = classLevel(character, "druid");
  if (level < 2) return null;
  if (level >= 8) return { maxCr: 1, fly: true, swim: true };
  if (level >= 4) return { maxCr: 0.5, fly: false, swim: true };
  return { maxCr: 0.25, fly: false, swim: character.edition === "2024" };
}

export interface BeastLike {
  edition: Edition;
  type: string;
  crValue: number;
  speed: string;
}

// ¿Puede transformarse en esta criatura? (solo bestias de su edición que cumplan los límites)
export function canWildShapeInto(beast: BeastLike, edition: Edition, limits: WildShapeLimits): boolean {
  if (beast.edition !== edition || !/^bestia/i.test(beast.type)) return false;
  if (beast.crValue > limits.maxCr) return false;
  if (!limits.fly && /\bvolar\b/i.test(beast.speed)) return false;
  if (!limits.swim && /\bnadar\b/i.test(beast.speed)) return false;
  return true;
}

// Daño a la forma (2014: la bestia tiene sus propios PG). Lo que sobra pasa a tus PG y vuelves a tu forma.
export function damageWildShape(
  form: { hp: number },
  amount: number,
): { formHp: number; overflow: number; reverted: boolean } {
  const formHp = form.hp - amount;
  if (formHp > 0) return { formHp, overflow: 0, reverted: false };
  return { formHp: 0, overflow: -formHp, reverted: true };
}
