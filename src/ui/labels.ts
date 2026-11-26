import { totalLevel, type Ability, type Character, type ProficiencyLevel, type SkillId } from "../models/character";
import type { ConditionId } from "../rules/core/conditions";

export const abilityLabels: Record<Ability, { short: string; long: string }> = {
  str: { short: "FUE", long: "Fuerza" },
  dex: { short: "DES", long: "Destreza" },
  con: { short: "CON", long: "Constitución" },
  int: { short: "INT", long: "Inteligencia" },
  wis: { short: "SAB", long: "Sabiduría" },
  cha: { short: "CAR", long: "Carisma" },
};

export const skillLabels: Record<SkillId, string> = {
  acrobatics: "Acrobacias",
  animalHandling: "Trato con animales",
  arcana: "Conocimiento arcano",
  athletics: "Atletismo",
  deception: "Engaño",
  history: "Historia",
  insight: "Perspicacia",
  intimidation: "Intimidación",
  investigation: "Investigación",
  medicine: "Medicina",
  nature: "Naturaleza",
  perception: "Percepción",
  performance: "Interpretación",
  persuasion: "Persuasión",
  religion: "Religión",
  sleightOfHand: "Juego de manos",
  stealth: "Sigilo",
  survival: "Supervivencia",
};

export const proficiencyLevelLabels: Record<ProficiencyLevel, { symbol: string; name: string }> = {
  none: { symbol: "○", name: "Sin competencia" },
  proficient: { symbol: "●", name: "Competencia" },
  expertise: { symbol: "◆", name: "Pericia" },
  half: { symbol: "◐", name: "Media competencia" },
};

export const conditionLabels: Record<ConditionId, string> = {
  blinded: "Cegado",
  charmed: "Hechizado",
  deafened: "Ensordecido",
  frightened: "Asustado",
  grappled: "Agarrado",
  incapacitated: "Incapacitado",
  invisible: "Invisible",
  paralyzed: "Paralizado",
  petrified: "Petrificado",
  poisoned: "Envenenado",
  prone: "Derribado",
  restrained: "Apresado",
  stunned: "Aturdido",
  unconscious: "Inconsciente",
};

export function formatClasses(character: Pick<Character, "classes">): string {
  return character.classes
    .map((characterClass) =>
      characterClass.subclass ? `${characterClass.name} (${characterClass.subclass})` : characterClass.name,
    )
    .join(" / ");
}

// "Elfa · Maga (Evocación) · Nivel 5" — se usa en la lista y en la hoja.
export function characterSubtitle(character: Pick<Character, "species" | "classes">): string {
  return [character.species, formatClasses(character), `Nivel ${totalLevel(character)}`]
    .filter(Boolean)
    .join(" · ");
}

export function formatModifier(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}