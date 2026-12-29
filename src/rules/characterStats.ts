import { findClass } from "../content/characterOptions";
import { getCustomSubclasses } from "../content/customContent";
import { totalLevel, type Ability, type Character, type ProficiencyLevel, type SkillId } from "../models/character";
import { abilityModifier } from "./core/abilities";
import { proficiencyContribution } from "./core/checks";
import { effectTotals, unarmoredDefenseBonus } from "./core/effects";
import { finalScores, itemModifiers } from "./core/itemEffects";
import { computeArmorClass, encumbrance, totalWeight, type ArmorClassResult, type LoadResult } from "./core/equipment";
import { xpProgress, type XpProgress } from "./core/experience";
import { hitDiceTotals, remainingHitDice, type HitDiceCount } from "./core/hitDice";
import { proficiencyBonus } from "./core/proficiency";
import { ABILITIES, SKILLS } from "./core/skills";
import { activeEffects, summarizeEffects, type EffectSummary } from "./core/sheetEffects";
import { pactSlots, spellAttackBonus, spellSaveDc, spellSlots } from "./core/spellcasting";
import { fastMovement } from "./core/martial";
import { auraOfProtection, unarmoredMovement } from "./core/classCombat";
import { classSaveProficiencies, halfProficiency } from "./core/classTraits";
import { sacredWeaponBonus } from "./core/classTraits";

export interface SaveStat {
  ability: Ability;
  proficient: boolean;
  bonus: number;
  fromFeature: boolean; // la competencia la da un rasgo (no la marcó el jugador)
}

export interface SkillStat {
  skill: SkillId;
  ability: Ability;
  level: ProficiencyLevel;
  ownLevel: ProficiencyLevel; // lo que marcó el jugador (level puede ser mayor por un rasgo)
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
  // De los rasgos con efectos (subclases del asistente o de paquetes):
  attackBonus: number; // se suma a las tiradas de ataque con armas
  damageBonus: number; // se suma al daño de las armas
  extraDamage: EffectSummary["extraDamage"];
  extraProficiencies: EffectSummary["proficiencies"];
  alwaysPrepared: EffectSummary["alwaysPrepared"];
}

export function skillLevel(character: Pick<Character, "proficiencies">, skill: SkillId): ProficiencyLevel {
  return character.proficiencies.skills.find((entry) => entry.id === skill)?.level ?? "none";
}

// Calcula todos los valores derivados del personaje en un solo lugar.
// Las pantallas solo muestran lo que devuelve esta función; nunca calculan por su cuenta.
export function computeStats(character: Character): CharacterStats {
  const level = totalLevel(character);
  const bonus = proficiencyBonus(level);
  const scores = finalScores(character); // con los objetos que fijan características

  const modifiers = Object.fromEntries(
    ABILITIES.map((ability) => [ability, abilityModifier(scores[ability])]),
  ) as Record<Ability, number>;

  // Armadura primero: algunos efectos solo cuentan con armadura puesta.
  const baseArmorClass = computeArmorClass(character.inventory, modifiers.dex, character.combat.acMisc);
  const sheet = summarizeEffects(activeEffects(character, getCustomSubclasses()), bonus, baseArmorClass.armored);
  // Objetos mágicos activos (equipados, o sintonizados si lo necesitan).
  const items = itemModifiers(character, !baseArmorClass.armored && !baseArmorClass.shield);

  // Aura de protección del paladín: su Carisma a todas sus salvaciones.
  const aura = auraOfProtection(character, modifiers.cha);
  const classSaves = classSaveProficiencies(character); // Alma de diamante, Mente escurridiza…
  const saves = ABILITIES.map((ability) => {
    const own = character.proficiencies.saves.includes(ability);
    const proficient = own || sheet.saves.has(ability) || classSaves.includes(ability);
    return {
      ability,
      proficient,
      bonus: modifiers[ability] + (proficient ? bonus : 0) + sheet.bonus.save + items.bonus.save + aura,
      fromFeature: !own && proficient,
    };
  });

  const skills = SKILLS.map(({ id, ability }) => {
    const ownLevel = skillLevel(character, id);
    const skill = bestLevel(ownLevel, sheet.skills.get(id));
    return {
      skill: id,
      ability,
      level: skill,
      ownLevel,
      // Polivalente / Atleta excepcional: medio bonificador si no tiene competencia.
      bonus:
        modifiers[ability] +
        (skill === "none" ? halfProficiency(character, ability, bonus) : proficiencyContribution(skill, bonus)) +
        items.bonus.check,
    };
  });

  const perception = skills.find((stat) => stat.skill === "perception");
  const weight = totalWeight(character.inventory, character.currency);

  // CA: armadura y objetos, más efectos de dotes (p. ej. Defensa) y Defensa sin armadura de la clase.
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
            saveDc: spellSaveDc(modifiers[characterClass.spellAbility], bonus) + items.bonus.spellDc,
            attackBonus: spellAttackBonus(modifiers[characterClass.spellAbility], bonus) + items.bonus.spellAttack,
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
    initiative:
      modifiers.dex +
      effects.initiative +
      sheet.bonus.initiative +
      items.bonus.initiative +
      items.bonus.check + // la iniciativa es una prueba de Destreza
      halfProficiency(character, "dex", bonus),
    passivePerception: 10 + (perception?.bonus ?? modifiers.wis),
    speed:
      character.combat.speed +
      effects.speed +
      sheet.bonus.speed +
      items.bonus.speed +
      fastMovement(character) +
      unarmoredMovement(character, baseArmorClass.armored, baseArmorClass.shield),
    armorClass: {
      ...baseArmorClass,
      value: baseArmorClass.value + effects.ac + unarmored + sheet.bonus.ac + items.bonus.ac,
    },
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
    attackBonus: sheet.bonus.attack + items.bonus.attack + sacredWeaponBonus(character, modifiers.cha),
    damageBonus: sheet.bonus.damage + items.bonus.damage,
    extraDamage: sheet.extraDamage,
    extraProficiencies: sheet.proficiencies,
    alwaysPrepared: sheet.alwaysPrepared,
  };
}

const LEVEL_ORDER: ProficiencyLevel[] = ["none", "half", "proficient", "expertise"];
// La mayor entre lo que marcó el jugador y lo que da un rasgo.
function bestLevel(own: ProficiencyLevel, fromEffect: ProficiencyLevel | undefined): ProficiencyLevel {
  if (!fromEffect) return own;
  return LEVEL_ORDER.indexOf(fromEffect) > LEVEL_ORDER.indexOf(own) ? fromEffect : own;
}
