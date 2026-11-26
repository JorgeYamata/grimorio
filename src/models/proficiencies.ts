import type { Ability, Character, ProficiencyLevel, SkillId } from "./character";

type Proficiencies = Character["proficiencies"];

// Activa o desactiva la competencia en una tirada de salvación.
export function toggleSaveProficiency(proficiencies: Proficiencies, ability: Ability): Proficiencies {
  const hasIt = proficiencies.saves.includes(ability);
  return {
    ...proficiencies,
    saves: hasIt ? proficiencies.saves.filter((save) => save !== ability) : [...proficiencies.saves, ability],
  };
}

// Cambia el nivel de competencia de una habilidad sin duplicarla en la lista.
export function setSkillLevel(proficiencies: Proficiencies, skill: SkillId, level: ProficiencyLevel): Proficiencies {
  const others = proficiencies.skills.filter((entry) => entry.id !== skill);
  if (level === "none") {
    return { ...proficiencies, skills: others };
  }
  return { ...proficiencies, skills: [...others, { id: skill, level }] };
}

const skillLevelCycle: ProficiencyLevel[] = ["none", "proficient", "expertise", "half"];

// Orden al tocar el botón: sin competencia → competencia → pericia → media → sin competencia.
export function nextSkillLevel(level: ProficiencyLevel): ProficiencyLevel {
  return skillLevelCycle[(skillLevelCycle.indexOf(level) + 1) % skillLevelCycle.length];
}