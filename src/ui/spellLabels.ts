import type { CasterType } from "../models/character";
import type { Spell, SpellClass, SpellSchool } from "../models/spell";

export const schoolLabels: Record<SpellSchool, string> = {
  abjuration: "Abjuración",
  conjuration: "Conjuración",
  divination: "Adivinación",
  enchantment: "Encantamiento",
  evocation: "Evocación",
  illusion: "Ilusión",
  necromancy: "Nigromancia",
  transmutation: "Transmutación",
};

export const spellClassLabels: Record<SpellClass, string> = {
  bard: "Bardo",
  cleric: "Clérigo",
  druid: "Druida",
  paladin: "Paladín",
  ranger: "Explorador",
  sorcerer: "Hechicero",
  warlock: "Brujo",
  wizard: "Mago",
};

export const casterTypeLabels: Record<CasterType, string> = {
  none: "No lanza conjuros",
  full: "Completo",
  half: "Medio",
  third: "Un tercio",
  pact: "Pacto (brujo)",
};

export function spellLevelLabel(level: number): string {
  return level === 0 ? "Truco" : `Nivel ${level}`;
}

// "V, S, M (una luciérnaga o musgo fosforescente)"
export function componentsLabel(components: Spell["components"]): string {
  const parts = [components.verbal && "V", components.somatic && "S", components.material && "M"].filter(Boolean);
  const material = components.material && components.materialDescription ? ` (${components.materialDescription})` : "";
  return parts.join(", ") + material;
}