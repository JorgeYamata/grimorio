import type { Ability, Edition, SkillId } from "../../models/character";

export interface BackgroundDefinition {
  id: string;
  edition: Edition;
  source: string;
  name: string;
  skills: SkillId[]; // competencias en habilidades que otorga
  // Solo en 2024: las tres características entre las que se reparte +2/+1 o +1/+1/+1.
  abilityOptions: Ability[];
  originFeatId: string | null; // solo en 2024: dote de origen
}

export const BACKGROUNDS: BackgroundDefinition[] = [
  // ----- Reglas 2014 (SRD 5.1) -----
  {
    id: "srd51:acolyte",
    edition: "2014",
    source: "SRD 5.1",
    name: "Acólito",
    skills: ["insight", "religion"],
    abilityOptions: [],
    originFeatId: null,
  },

  // ----- Reglas 2024 (SRD 5.2.1) -----
  {
    id: "srd521:acolyte",
    edition: "2024",
    source: "SRD 5.2.1",
    name: "Acólito",
    skills: ["insight", "religion"],
    abilityOptions: ["int", "wis", "cha"],
    originFeatId: "srd521:magic-initiate-cleric",
  },
  {
    id: "srd521:criminal",
    edition: "2024",
    source: "SRD 5.2.1",
    name: "Criminal",
    skills: ["sleightOfHand", "stealth"],
    abilityOptions: ["dex", "con", "int"],
    originFeatId: "srd521:alert",
  },
  {
    id: "srd521:sage",
    edition: "2024",
    source: "SRD 5.2.1",
    name: "Sabio",
    skills: ["arcana", "history"],
    abilityOptions: ["con", "int", "wis"],
    originFeatId: "srd521:magic-initiate-wizard",
  },
  {
    id: "srd521:soldier",
    edition: "2024",
    source: "SRD 5.2.1",
    name: "Soldado",
    skills: ["athletics", "intimidation"],
    abilityOptions: ["str", "dex", "con"],
    originFeatId: "srd521:savage-attacker",
  },
];
