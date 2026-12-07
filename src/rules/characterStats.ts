import { findClass } from "../content/characterOptions";
import { totalLevel, type Ability, type Character, type ProficiencyLevel, type SkillId } from "../models/character";
import { abilityModifier } from "./core/abilities";
import { proficiencyContribution } from "./core/checks";
import { effectiveScores, effectTotals, unarmoredDefenseBonus } from "./core/effects";
import { computeArmorClass, encumbrance, totalWeight, type ArmorClassResult, type LoadResult } from "./core/equipment";
import { xpProgress, type XpProgress } from "./core/experience";
import { hitDiceTotals, remainingHitDice, type HitDiceCount } from "./core/hitDice";
import { proficiencyBonus } from "./core/proficiency";
import { ABILITIES, SKILLS } from "./core/skills";
import { pactSlots, spellAttackBonus, spellSaveDc, spellSlots } from "./core/spellcasting";

export interface SaveStat {
  ability: Ability;
  proficient: boolean;
  bonus: number;
}

export interface SkillStat {
  skill: SkillId;
  ability: Ability;
  level: ProficiencyLevel;
  bonus: number;
}

export interface SpellcastingClassStat {
  classIndex: number;
  className: string;
  ability: Ability;
  saveDc: number;
  attackBonus: number;
}

export interface SpellcastingStats {
  classes: SpellcastingClassStat[];
  slots: number[]; // espacios totales por nivel de conjuro (posición 0 = nivel 1)
  pact: { count: number; level: number };
}

export interface CharacterStats {
  level: number; // nivel total
  proficiencyBonus: number;
  abilityScores: Record<Ability, number>; // puntuación final (base + aumentos)
  modifiers: Record<Ability, number>;
  saves: SaveStat[];
  skills: SkillStat[];
  initiative: number;
  passivePerception: number;
  speed: number;
  armorClass: ArmorClassResult;
  totalWeight: number;
  load: LoadResult;
  spellcasting: SpellcastingStats;
  hitDice: { totals: HitDiceCount; remaining: HitDiceCount };
  experience: XpProgress & { canLevelUp: boolean };
}

export function skillLevel(character: Pick<Character, "proficiencies">, skill: SkillId): ProficiencyLevel {
  return character.proficiencies.skills.find((entry) => entry.id === skill)?.level ?? "none";
}

// Calcula todos los valores derivados del personaje en un solo lugar.
// Las pantallas solo muestran lo que devuelve esta función; nunca calculan por su cuenta.
export function computeStats(character: Character): CharacterStats {
  const level = totalLevel(character);
  const bonus = proficiencyBonus(level);
  const scores = effectiveScores(character.abilityScores, character.abilityBonuses);

  const modifiers = Object.fromEntries(
    ABILITIES.map((ability) => [ability, abilityModifier(scores[ability])]),
  ) as Record<Ability, number>;

  const saves = ABILITIES.map((ability) => {
    const proficient = character.proficiencies.saves.includes(ability);
    return { ability, proficient, bonus: modifiers[ability] + (proficient ? bonus : 0) };
  });

  const skills = SKILLS.map(({ id, ability }) => {
    const skill = skillLevel(character, id);
    return { skill: id, ability, level: skill, bonus: modifiers[ability] + proficiencyContribution(skill, bonus) };
  });

  const perception = skills.find((stat) => stat.skill === "perception");
  const weight = totalWeight(character.inventory, character.currency);

  // CA: armadura y objetos, más efectos de dotes (p. ej. Defensa) y Defensa sin armadura de la clase.
  const baseArmorClass = computeArmorClass(character.inventory, modifiers.dex, character.combat.acMisc);
  const effects = effectTotals(character.feats, bonus, baseArmorClass.armored);
  const classDefinitions = character.classes.map((characterClass) =>
    findClass(character.edition, characterClass.classId),
  );
  const unarmored = unarmoredDefenseBonus(
    classDefinitions.map((definition) => definition?.unarmoredDefense ?? null),
    modifiers,
    baseArmorClass.armored,
    baseArmorClass.shield,
  );

  // CD y ataque de conjuros por cada clase que tenga característica para lanzar.
  const spellcastingClasses = character.classes.flatMap((characterClass, index) =>
    characterClass.spellAbility
      ? [
          {
            classIndex: index,
            className: characterClass.name,
            ability: characterClass.spellAbility,
            saveDc: spellSaveDc(modifiers[characterClass.spellAbility], bonus),
            attackBonus: spellAttackBonus(modifiers[characterClass.spellAbility], bonus),
          },
        ]
      : [],
  );

  const hitDice = hitDiceTotals(character.classes);
  const experience = xpProgress(character.xp);

  return {
    level,
    proficiencyBonus: bonus,
    abilityScores: scores,
    modifiers,
    saves,
    skills,
    initiative: modifiers.dex + effects.initiative,
    passivePerception: 10 + (perception?.bonus ?? modifiers.wis),
    speed: character.combat.speed + effects.speed,
    armorClass: { ...baseArmorClass, value: baseArmorClass.value + effects.ac + unarmored },
    totalWeight: weight,
    load: encumbrance(character.houseRules.encumbrance, scores.str, weight),
    spellcasting: {
      classes: spellcastingClasses,
      slots: spellSlots(character.classes, character.edition),
      pact: pactSlots(character.classes),
    },
    hitDice: { totals: hitDice, remaining: remainingHitDice(hitDice, character.combat.hitDiceUsed) },
    experience: {
      ...experience,
      canLevelUp:
        (character.dmTable ? (character.dmTable.levelMode ?? "xp") : character.levelMode) === "xp" &&
        experience.levelFromXp > level &&
        level < 20,
    },
  };
}
