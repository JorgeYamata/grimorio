import { findSubclass } from "../../content/subclassOptions";
import type { Ability, Character, Edition } from "../../models/character";
import { withBonus } from "./attacks";

// Rasgos de combate de las clases del SRD que cambian los números de la hoja:
// Ataque extra, Estilos de combate, Ataque furtivo, Artes marciales y Movimiento sin armadura del monje,
// Aura de protección y Castigo divino del paladín.

type ClassSource = Pick<Character, "classes">;

export const classLevel = (character: ClassSource, classId: string) =>
  character.classes.find((characterClass) => characterClass.classId === classId)?.level ?? 0;

// ¿La subclase es la del SRD de esa clase? (Berserker, Campeón, Vida, Dracónico, Evocación, Cazador…)
export function hasSrdSubclass(character: Pick<Character, "classes" | "edition">, classId: string): boolean {
  const characterClass = character.classes.find((item) => item.classId === classId);
  if (!characterClass) return false;
  return findSubclass(classId, character.edition, characterClass.subclass)?.source === "SRD";
}

// Ataques por acción de Atacar: guerrero 2/3/4 (niveles 5/11/20); bárbaro, monje, paladín y explorador 2 desde el 5.
export function attacksPerAction(character: ClassSource): number {
  const fighter = classLevel(character, "fighter");
  const fromFighter = fighter >= 20 ? 4 : fighter >= 11 ? 3 : fighter >= 5 ? 2 : 1;
  const others = ["barbarian", "monk", "paladin", "ranger"].some((classId) => classLevel(character, classId) >= 5);
  return Math.max(fromFighter, others ? 2 : 1);
}

export type FightingStyle = "archery" | "defense" | "dueling" | "greatWeapon" | "twoWeapon";

const STYLE_IDS: Record<string, FightingStyle> = {
  "fighting-style-archery": "archery",
  "fighting-style-defense": "defense",
  "fighting-style-dueling": "dueling",
  "fighting-style-great-weapon": "greatWeapon",
  "fighting-style-two-weapon": "twoWeapon",
};

// Estilos de combate que tiene (por la dote del catálogo, de cualquier edición).
export function fightingStyles(character: Pick<Character, "feats">): Set<FightingStyle> {
  const styles = new Set<FightingStyle>();
  for (const feat of character.feats) {
    const key = feat.featId?.split(":")[1];
    if (key && STYLE_IDS[key]) styles.add(STYLE_IDS[key]);
  }
  return styles;
}

export interface WeaponShape {
  ranged: boolean; // arma a distancia (no arrojadiza)
  twoHanded: boolean; // a dos manos, o versátil usada a dos manos
  light: boolean;
}

// Lo que suman los estilos a un ataque con arma.
export function styleBonus(
  character: Pick<Character, "feats" | "edition">,
  weapon: WeaponShape,
): { attack: number; damage: number; notes: string[] } {
  const styles = fightingStyles(character);
  const result = { attack: 0, damage: 0, notes: [] as string[] };
  if (styles.has("archery") && weapon.ranged) {
    result.attack += 2;
    result.notes.push("Tiro con arco +2");
  }
  if (styles.has("dueling") && !weapon.ranged && !weapon.twoHanded) {
    result.damage += 2;
    result.notes.push("Duelo +2 al daño (sin otra arma en la otra mano)");
  }
  if (styles.has("greatWeapon") && !weapon.ranged && weapon.twoHanded) {
    result.notes.push(
      character.edition === "2024"
        ? "Armas a dos manos: los 1 y 2 de los dados de daño cuentan como 3"
        : "Armas a dos manos: vuelve a tirar los 1 y 2 de los dados de daño (una vez)",
    );
  }
  return result;
}

// Ataque con la mano torpe (arma ligera): sin modificador al daño salvo que sea negativo o tengas el estilo.
export function offHandDamageMod(character: Pick<Character, "feats">, abilityMod: number): number {
  return abilityMod < 0 || fightingStyles(character).has("twoWeapon") ? abilityMod : 0;
}

// Ataque furtivo del pícaro: 1d6 por cada dos niveles (redondeando hacia arriba).
export function sneakAttackDice(character: ClassSource): string | null {
  const rogue = classLevel(character, "rogue");
  return rogue > 0 ? `${Math.ceil(rogue / 2)}d6` : null;
}

// Dado de Artes marciales del monje.
export function martialArtsDie(character: Pick<Character, "classes" | "edition">): number | null {
  const monk = classLevel(character, "monk");
  if (monk === 0) return null;
  const step = monk >= 17 ? 3 : monk >= 11 ? 2 : monk >= 5 ? 1 : 0;
  return (character.edition === "2024" ? [6, 8, 10, 12] : [4, 6, 8, 10])[step];
}

// Golpe desarmado del monje: Fuerza o Destreza (la mejor) y el dado de Artes marciales.
export function monkUnarmedStrike(
  die: number,
  modifiers: Record<Ability, number>,
  proficiencyBonus: number,
): { ability: Ability; attackBonus: number; damage: string } {
  const ability: Ability = modifiers.dex > modifiers.str ? "dex" : "str";
  return {
    ability,
    attackBonus: modifiers[ability] + proficiencyBonus,
    damage: withBonus(`1d${die}`, modifiers[ability]),
  };
}

// Movimiento sin armadura del monje: +10 pies desde el nivel 2, +5 cada 4 niveles (sin armadura ni escudo).
export function unarmoredMovement(character: ClassSource, armored: boolean, shield: boolean): number {
  const monk = classLevel(character, "monk");
  if (monk < 2 || armored || shield) return 0;
  return monk >= 18 ? 30 : monk >= 14 ? 25 : monk >= 10 ? 20 : monk >= 6 ? 15 : 10;
}

// Aura de protección del paladín (nivel 6): suma su modificador de Carisma (mínimo +1) a sus salvaciones.
export function auraOfProtection(character: ClassSource, charismaMod: number): number {
  return classLevel(character, "paladin") >= 6 ? Math.max(1, charismaMod) : 0;
}

// Castigo divino: 2d8 radiantes con un espacio de nivel 1, +1d8 por nivel más (2014: máximo 5d8),
// +1d8 contra no muertos e infernales. En un crítico se doblan los dados.
export function smiteDice(
  edition: Edition,
  slotLevel: number,
  options: { fiendOrUndead: boolean; critical: boolean },
): string {
  let count = 1 + slotLevel;
  if (edition === "2014") count = Math.min(5, count);
  if (options.fiendOrUndead) count += 1;
  if (options.critical) count *= 2;
  return `${count}d8`;
}

// ¿Tiene Castigo divino? (paladín nivel 2, en las dos ediciones)
export const canSmite = (character: ClassSource) => classLevel(character, "paladin") >= 2;

// Castigo divino mejorado (2014) / Golpes radiantes (2024): +1d8 radiante en cada impacto cuerpo a cuerpo.
export function radiantStrikes(character: Pick<Character, "classes" | "edition">): string | null {
  if (classLevel(character, "paladin") < 11) return null;
  return character.edition === "2024" ? "Golpes radiantes" : "Castigo divino mejorado";
}
