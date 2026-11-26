import type { Ability, SkillId } from "../../models/character";

export const ABILITIES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

// Las 18 habilidades y la característica que usa cada una. Son iguales en 2014 y 2024.
export const SKILLS: { id: SkillId; ability: Ability }[] = [
  { id: "acrobatics", ability: "dex" },
  { id: "animalHandling", ability: "wis" },
  { id: "arcana", ability: "int" },
  { id: "athletics", ability: "str" },
  { id: "deception", ability: "cha" },
  { id: "history", ability: "int" },
  { id: "insight", ability: "wis" },
  { id: "intimidation", ability: "cha" },
  { id: "investigation", ability: "int" },
  { id: "medicine", ability: "wis" },
  { id: "nature", ability: "int" },
  { id: "perception", ability: "wis" },
  { id: "performance", ability: "cha" },
  { id: "persuasion", ability: "cha" },
  { id: "religion", ability: "int" },
  { id: "sleightOfHand", ability: "dex" },
  { id: "stealth", ability: "dex" },
  { id: "survival", ability: "wis" },
];