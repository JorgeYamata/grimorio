import { totalLevel, type Ability, type Character, type ProficiencyLevel, type SkillId } from "../models/character";
import { abilityModifier } from "./core/abilities";
import { proficiencyContribution } from "./core/checks";
import {
  computeArmorClass,
  encumbrance,
  totalWeight,
  type ArmorClassResult,
  type LoadResult,
} from "./core/equipment";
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
  proficiencyBonus: number;
  modifiers: Record<Ability, number>;
  saves: SaveStat[];
  skills: SkillStat[];
  initiative: number;
  passivePerception: number;
  armorClass: ArmorClassResult;
  totalWeight: number;
  load: LoadResult;
  spellcasting: SpellcastingStats;
}

export function skillLevel(character: Pick<Character, "proficiencies">, skill: SkillId): ProficiencyLevel {
  return character.proficiencies.skills.find((entry) => entry.id === skill)?.level ?? "none";
}

// Calcula todos los valores derivados del personaje en un solo lugar.
// Las pantallas solo muestran lo que devuelve esta función; nunca calculan por su cuenta.
export function computeStats(character: Character): CharacterStats {
  const bonus = proficiencyBonus(totalLevel(character));

  const modifiers = Object.fromEntries(
    ABILITIES.map((ability) => [ability, abilityModifier(character.abilityScores[ability])]),
  ) as Record<Ability, number>;

  const saves = ABILITIES.map((ability) => {
    const proficient = character.proficiencies.saves.includes(ability);
    return { ability, proficient, bonus: modifiers[ability] + (proficient ? bonus : 0) };
  });

  const skills = SKILLS.map(({ id, ability }) => {
    const level = skillLevel(character, id);
    return { skill: id, ability, level, bonus: modifiers[ability] + proficiencyContribution(level, bonus) };
  });

  const perception = skills.find((stat) => stat.skill === "perception");
  const weight = totalWeight(character.inventory, character.currency);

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

  return {
    proficiencyBonus: bonus,
    modifiers,
    saves,
    skills,
    initiative: modifiers.dex,
    passivePerception: 10 + (perception?.bonus ?? modifiers.wis),
    armorClass: computeArmorClass(character.inventory, modifiers.dex, character.combat.acMisc),
    totalWeight: weight,
    load: encumbrance(character.houseRules.encumbrance, character.abilityScores.str, weight),
    spellcasting: {
      classes: spellcastingClasses,
      slots: spellSlots(character.classes, character.edition),
      pact: pactSlots(character.classes),
    },
  };
}