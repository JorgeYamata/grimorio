import type { Ability, CharacterClass, CriticalRule, InventoryItem, Weapon } from "../../models/character";
import { parseFormula } from "../dice";

// Clases competentes con todas las armas marciales (las demás, solo con las sencillas
// y algunas marciales concretas: márcalas a mano en el arma).
const MARTIAL_CLASSES = new Set(["barbarian", "fighter", "paladin", "ranger"]);

export function defaultWeaponProficiency(martial: boolean, classes: Pick<CharacterClass, "classId">[]): boolean {
  if (!martial) return true;
  return classes.some(
    (characterClass) => characterClass.classId !== null && MARTIAL_CLASSES.has(characterClass.classId),
  );
}

// Fuerza para cuerpo a cuerpo, Destreza a distancia; las armas sutiles usan la mejor de las dos.
// Las arrojadizas cuerpo a cuerpo (daga, jabalina) usan la de cuerpo a cuerpo.
export function weaponAbility(weapon: Pick<Weapon, "kind" | "finesse">, modifiers: Record<Ability, number>): Ability {
  if (weapon.finesse) return modifiers.dex > modifiers.str ? "dex" : "str";
  return weapon.kind === "ranged" ? "dex" : "str";
}

// "1d8" + 3 → "1d8+3"; con bonificador negativo, "1d8-1".
export function withBonus(dice: string, bonus: number): string {
  const clean = dice.replace(/\s+/g, "");
  if (bonus === 0) return clean;
  return bonus > 0 ? `${clean}+${bonus}` : `${clean}${bonus}`;
}

// Golpe crítico. El modificador nunca se duplica.
// double (manual): se tiran el doble de dados → "1d8+3" pasa a "2d8+3".
// maxPlusRoll (regla de casa): un dado al máximo más uno tirado → "1d8+3" pasa a "8+1d8+3".
export function criticalFormula(formula: string, rule: CriticalRule = "double"): string {
  const parsed = parseFormula(formula);
  const dice = parsed.terms.map((term, index) => {
    const part = `${rule === "double" ? term.count * 2 : term.count}d${term.sides}`;
    if (index === 0) return term.sign < 0 ? `-${part}` : part;
    return term.sign < 0 ? `-${part}` : `+${part}`;
  });
  const rolled = withBonus(dice.join(""), parsed.modifier);
  if (rule === "double") return rolled;
  const maximum = parsed.terms.reduce((sum, term) => sum + term.sign * term.count * term.sides, 0);
  return `${maximum}${rolled.startsWith("-") ? "" : "+"}${rolled}`;
}

export interface WeaponAttack {
  ability: Ability;
  attackBonus: number;
  damage: string; // fórmula a una mano, p. ej. "1d8+3"
  versatileDamage: string | null; // a dos manos
  valid: boolean; // false si los dados de daño no se entienden
}

// extra: bonos de rasgos que se suman a todas las armas (p. ej. una subclase con +1 al ataque).
export function weaponAttack(
  weapon: Weapon,
  modifiers: Record<Ability, number>,
  proficiencyBonus: number,
  extra: { attack: number; damage: number } = { attack: 0, damage: 0 },
): WeaponAttack {
  const ability = weaponAbility(weapon, modifiers);
  const abilityMod = modifiers[ability];
  const attackBonus = abilityMod + (weapon.proficient ? proficiencyBonus : 0) + weapon.attackBonus + extra.attack;
  const damageMod = abilityMod + weapon.damageBonus + extra.damage;
  let valid = true;
  try {
    parseFormula(weapon.damage);
    if (weapon.versatile) parseFormula(weapon.versatile);
    if (weapon.extraDice) parseFormula(weapon.extraDice);
  } catch {
    valid = false;
  }
  return {
    ability,
    attackBonus,
    damage: withBonus(withExtraDice(weapon.damage, weapon.extraDice), damageMod),
    versatileDamage: weapon.versatile ? withBonus(withExtraDice(weapon.versatile, weapon.extraDice), damageMod) : null,
    valid,
  };
}

// Dados extra de un arma mágica (p. ej. 2d6 de fuego) en la misma tirada de daño.
const withExtraDice = (dice: string, extra: string | null | undefined) =>
  extra ? `${dice.replace(/\s+/g, "")}+${extra.replace(/\s+/g, "")}` : dice;

// Golpe desarmado: ataque con Fuerza + competencia; daño 1 + Fuerza (mínimo 1 en total).
export function unarmedStrike(modifiers: Record<Ability, number>, proficiencyBonus: number) {
  return { attackBonus: modifiers.str + proficiencyBonus, damage: Math.max(1, 1 + modifiers.str) };
}

// Armas del inventario que se pueden usar para atacar: primero las equipadas.
export function attackableWeapons(inventory: InventoryItem[]): (InventoryItem & { weapon: Weapon })[] {
  return inventory
    .filter((item): item is InventoryItem & { weapon: Weapon } => item.weapon !== null && item.quantity > 0)
    .sort((a, b) => Number(b.equipped) - Number(a.equipped));
}
