import type { Ability, CharacterClass, CriticalRule, DamageType } from "../../models/character";
import type { Spell, SpellEffect } from "../../models/spell";
import { parseFormula } from "../dice";
import { criticalFormula, withBonus } from "./attacks";

// Los trucos mejoran en los niveles de personaje 5, 11 y 17: ×1, ×2, ×3, ×4.
export function cantripTier(characterLevel: number): number {
  if (characterLevel >= 17) return 4;
  if (characterLevel >= 11) return 3;
  if (characterLevel >= 5) return 2;
  return 1;
}

// Suma grupos de dados juntando los del mismo tipo: "1d8" + "1d8" + "1d6" → "2d8+1d6".
function mergeDice(groups: { count: number; sides: number }[]): string {
  const bySides = new Map<number, number>();
  for (const group of groups) {
    if (group.count > 0) bySides.set(group.sides, (bySides.get(group.sides) ?? 0) + group.count);
  }
  return [...bySides.entries()].map(([sides, count]) => `${count}d${sides}`).join("+");
}

function diceGroups(dice: string, times: number) {
  if (dice.trim() === "" || times <= 0) return [];
  return parseFormula(dice).terms.map((term) => ({
    count: term.count * times,
    sides: term.sides,
  }));
}

// Nivel efectivo al que se lanza: los trucos se quedan en 0 y no se puede bajar del nivel del hechizo.
function upcastSteps(spell: Pick<Spell, "level">, castLevel: number): number {
  if (spell.level === 0) return 0;
  return Math.max(0, castLevel - spell.level);
}

export interface SpellCaster {
  ability: Ability;
  modifier: number;
  attackBonus: number;
  saveDc: number;
  perInstanceBonus?: number; // rasgos que suman a cada rayo (Explosión agonizante)
  flatBonus?: number; // rasgos que suman una vez al daño (Lanzamiento potente, Evocación potenciada…)
}

export interface SpellAmount {
  kind: "damage" | "healing";
  damageType: DamageType | null;
  instances: number; // rayos o dardos (1 si no aplica)
  perInstance: string; // fórmula de cada rayo, p. ej. "1d4+1"
  formula: string; // fórmula total que se tira, p. ej. "3d4+3"
}

export interface SpellCastPlan {
  castLevel: number;
  attackBonus: number | null; // solo si el hechizo pide tirada de ataque
  save: { ability: Ability; dc: number; halfOnSave: boolean } | null;
  amount: SpellAmount | null;
  critical: string | null; // daño de crítico (solo hechizos de ataque con daño)
}

// Calcula las tiradas de un hechizo lanzado a cierto nivel por cierto personaje.
export function planSpellCast(
  spell: Pick<Spell, "level">,
  effect: SpellEffect,
  castLevel: number,
  characterLevel: number,
  caster: SpellCaster,
  criticalRule: CriticalRule = "double",
): SpellCastPlan {
  const steps = upcastSteps(spell, castLevel);
  const tier = spell.level === 0 ? cantripTier(characterLevel) : 1;

  let instances = effect.instances + effect.upcastInstances * steps;
  if (spell.level === 0 && effect.cantripScaling === "instances") instances = effect.instances * tier;
  const diceTimes = effect.cantripScaling === "dice" ? tier : 1;

  let amount: SpellAmount | null = null;
  const baseGroups = diceGroups(effect.dice, diceTimes);
  if (baseGroups.length > 0) {
    const upcastGroups = diceGroups(effect.upcastDice, Math.floor(steps / effect.upcastEvery));
    const perDice = mergeDice([...baseGroups, ...upcastGroups]);
    const traits = effect.resolution === "heal" ? 0 : (caster.perInstanceBonus ?? 0);
    const flat = effect.resolution === "heal" ? 0 : (caster.flatBonus ?? 0);
    const perModifier = (effect.addModifier ? caster.modifier : 0) + effect.bonus + traits;
    const perInstance = withBonus(perDice, perModifier);
    const totalDice = mergeDice(
      parseFormula(perDice).terms.map((term) => ({
        count: term.count * instances,
        sides: term.sides,
      })),
    );
    amount = {
      kind: effect.resolution === "heal" ? "healing" : "damage",
      damageType: effect.resolution === "heal" ? null : effect.damageType,
      instances,
      perInstance,
      formula: withBonus(totalDice, perModifier * instances + flat),
    };
  }

  const isAttack = effect.resolution === "attack";
  return {
    castLevel: spell.level === 0 ? 0 : castLevel,
    attackBonus: isAttack ? caster.attackBonus : null,
    save:
      effect.resolution === "save" && effect.save
        ? {
            ability: effect.save,
            dc: caster.saveDc,
            halfOnSave: effect.halfOnSave,
          }
        : null,
    amount,
    critical: isAttack && amount ? criticalFormula(amount.formula, criticalRule) : null,
  };
}

// Con qué clase se lanza el hechizo: la primera cuya lista lo incluye; si ninguna, la primera lanzadora.
export function casterClassFor<T extends { classIndex: number }>(
  spell: Pick<Spell, "classes">,
  casterClasses: T[],
  classes: Pick<CharacterClass, "classId">[],
): T | null {
  const matching = casterClasses.find((casterClass) => {
    const classId = classes[casterClass.classIndex]?.classId;
    return classId !== null && classId !== undefined && (spell.classes as string[]).includes(classId);
  });
  return matching ?? casterClasses[0] ?? null;
}
