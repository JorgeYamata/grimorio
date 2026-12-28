import { findSubclass } from "../../content/subclassOptions";
import type { Character } from "../../models/character";
import { radiantStrikes, sneakAttackDice } from "./classCombat";
import { itemModifiers } from "./itemEffects";

// Reglas de combate de las clases marciales del SRD que la hoja calcula sola:
// Furia (bárbaro), Frenesí (Berserker 2024), Golpe brutal (bárbaro 2024) y Crítico mejorado (Campeón).

type MartialSource = Pick<Character, "classes" | "edition" | "combat">;

const levelOf = (character: Pick<Character, "classes">, classId: string) =>
  character.classes.find((characterClass) => characterClass.classId === classId)?.level ?? 0;

// ¿La subclase es la del SRD de esa clase? (Berserker, Campeón…)
function hasSrdSubclass(character: Pick<Character, "classes" | "edition">, classId: string): boolean {
  const characterClass = character.classes.find((item) => item.classId === classId);
  if (!characterClass) return false;
  return findSubclass(classId, character.edition, characterClass.subclass)?.source === "SRD";
}

// Daño de furia: +2, +3 desde nivel 9, +4 desde nivel 16 (igual en 2014 y 2024).
export function rageDamage(barbarianLevel: number): number {
  if (barbarianLevel >= 16) return 4;
  if (barbarianLevel >= 9) return 3;
  return 2;
}

export function isRaging(character: MartialSource): boolean {
  return levelOf(character, "barbarian") > 0 && character.combat.raging;
}

// Crítico mejorado (nivel 3: 19-20) y superior (nivel 15: 18-20) del Campeón.
export function criticalThreshold(character: Pick<Character, "classes" | "edition">): number {
  const fighter = levelOf(character, "fighter");
  if (!hasSrdSubclass(character, "fighter")) return 20;
  if (fighter >= 15) return 18;
  if (fighter >= 3) return 19;
  return 20;
}

export interface AttackExtra {
  label: string; // "Frenesí", "Golpe brutal"
  dice: string; // "3d6"
  note: string;
}

export interface MartialAttack {
  damageBonus: number; // daño de furia (ya incluido en la fórmula del arma)
  critOn: number; // 20, 19 o 18
  extras: AttackExtra[]; // botones de daño extra
}

// Lo que cambia en un ataque con arma (o desarmado). strength: si el ataque usa Fuerza; ranged: a distancia.
// finesse: arma sutil (para el Ataque furtivo).
export function martialAttack(
  character: MartialSource,
  attack: { strength: boolean; ranged: boolean; finesse?: boolean },
): MartialAttack {
  const barbarian = levelOf(character, "barbarian");
  const raging = isRaging(character);
  // 2014: ataques cuerpo a cuerpo con Fuerza. 2024: cualquier ataque con Fuerza.
  const rageApplies = raging && attack.strength && (character.edition === "2024" || !attack.ranged);
  const extras: AttackExtra[] = [];
  if (raging && character.edition === "2024" && attack.strength) {
    if (hasSrdSubclass(character, "barbarian") && barbarian >= 3) {
      extras.push({
        label: "Frenesí",
        dice: `${rageDamage(barbarian)}d6`,
        note: "el primer impacto del turno con Ataque temerario",
      });
    }
    if (barbarian >= 9) {
      extras.push({
        label: "Golpe brutal",
        dice: barbarian >= 17 ? "2d10" : "1d10",
        note: "con Ataque temerario, renunciando a la ventaja en ese ataque",
      });
    }
  }
  const sneak = sneakAttackDice(character);
  if (sneak && (attack.finesse || attack.ranged)) {
    extras.push({
      label: "Ataque furtivo",
      dice: sneak,
      note: "una vez por turno: con ventaja, o con un aliado junto al objetivo y sin desventaja",
    });
  }
  const radiant = radiantStrikes(character);
  if (radiant && !attack.ranged) {
    extras.push({ label: radiant, dice: "1d8", note: "daño radiante en cada impacto cuerpo a cuerpo" });
  }
  return { damageBonus: rageApplies ? rageDamage(barbarian) : 0, critOn: criticalThreshold(character), extras };
}

// ¿Puede usar Ataque temerario? (bárbaro desde nivel 2)
export const canRecklessAttack = (character: Pick<Character, "classes">) => levelOf(character, "barbarian") >= 2;

// Resistencias automáticas al recibir daño: la Furia da resistencia a contundente, cortante y perforante.
// También las resistencias de los objetos mágicos activos (Anillo de resistencia).
export function damageAfterResistance(
  character: MartialSource & { inventory?: Character["inventory"] },
  amount: number,
  damageType: string | null,
): { amount: number; reason: string | null } {
  if (!damageType) return { amount, reason: null };
  if (isRaging(character) && ["bludgeoning", "piercing", "slashing"].includes(damageType)) {
    return { amount: Math.floor(amount / 2), reason: "resistencia por Furia" };
  }
  const item = itemModifiers(character.inventory).resistances.find((entry) => entry.damageType === damageType);
  if (item) return { amount: Math.floor(amount / 2), reason: `resistencia por ${item.source}` };
  return { amount, reason: null };
}

// Movimiento rápido (bárbaro nivel 5): +10 pies de velocidad si no lleva armadura pesada.
export function fastMovement(character: Pick<Character, "classes" | "inventory">): number {
  if (levelOf(character, "barbarian") < 5) return 0;
  const heavy = character.inventory.some((item) => item.equipped && item.armor?.type === "heavy");
  return heavy ? 0 : 10;
}
