import type { Ability, Edition } from "../../models/character";

export type CreatureSize = "medium" | "small" | "mediumOrSmall";

export interface SpeciesDefinition {
  id: string;
  edition: Edition;
  source: string;
  name: string;
  size: CreatureSize;
  speed: number; // pies
  // Solo en 2014: la raza da aumentos fijos de característica.
  abilityBonuses: { ability: Ability; value: number }[];
  note: string; // algo que el jugador debe completar a mano
}

const RACE_2014 = { edition: "2014" as const, source: "SRD 5.1" };
const SPECIES_2024 = { edition: "2024" as const, source: "SRD 5.2.1", abilityBonuses: [], note: "" };

export const SPECIES: SpeciesDefinition[] = [
  // ----- Reglas 2014 (SRD 5.1): razas con su subraza del SRD -----
  {
    ...RACE_2014,
    id: "srd51:hill-dwarf",
    name: "Enano de las colinas",
    size: "medium",
    speed: 25,
    abilityBonuses: [
      { ability: "con", value: 2 },
      { ability: "wis", value: 1 },
    ],
    note: "",
  },
  {
    ...RACE_2014,
    id: "srd51:high-elf",
    name: "Alto elfo",
    size: "medium",
    speed: 30,
    abilityBonuses: [
      { ability: "dex", value: 2 },
      { ability: "int", value: 1 },
    ],
    note: "",
  },
  {
    ...RACE_2014,
    id: "srd51:lightfoot-halfling",
    name: "Mediano piesligeros",
    size: "small",
    speed: 25,
    abilityBonuses: [
      { ability: "dex", value: 2 },
      { ability: "cha", value: 1 },
    ],
    note: "",
  },
  {
    ...RACE_2014,
    id: "srd51:human",
    name: "Humano",
    size: "medium",
    speed: 30,
    abilityBonuses: [
      { ability: "str", value: 1 },
      { ability: "dex", value: 1 },
      { ability: "con", value: 1 },
      { ability: "int", value: 1 },
      { ability: "wis", value: 1 },
      { ability: "cha", value: 1 },
    ],
    note: "",
  },
  {
    ...RACE_2014,
    id: "srd51:dragonborn",
    name: "Dracónido",
    size: "medium",
    speed: 30,
    abilityBonuses: [
      { ability: "str", value: 2 },
      { ability: "cha", value: 1 },
    ],
    note: "",
  },
  {
    ...RACE_2014,
    id: "srd51:rock-gnome",
    name: "Gnomo de las rocas",
    size: "small",
    speed: 25,
    abilityBonuses: [
      { ability: "int", value: 2 },
      { ability: "con", value: 1 },
    ],
    note: "",
  },
  {
    ...RACE_2014,
    id: "srd51:half-elf",
    name: "Semielfo",
    size: "medium",
    speed: 30,
    abilityBonuses: [{ ability: "cha", value: 2 }],
    note: "Agrega en Atributos +1 a otras dos características a tu elección.",
  },
  {
    ...RACE_2014,
    id: "srd51:half-orc",
    name: "Semiorco",
    size: "medium",
    speed: 30,
    abilityBonuses: [
      { ability: "str", value: 2 },
      { ability: "con", value: 1 },
    ],
    note: "",
  },
  {
    ...RACE_2014,
    id: "srd51:tiefling",
    name: "Tiefling",
    size: "medium",
    speed: 30,
    abilityBonuses: [
      { ability: "cha", value: 2 },
      { ability: "int", value: 1 },
    ],
    note: "",
  },

  // ----- Reglas 2024 (SRD 5.2.1): las especies no dan aumentos; los da el trasfondo -----
  { ...SPECIES_2024, id: "srd521:dragonborn", name: "Dracónido", size: "medium", speed: 30 },
  { ...SPECIES_2024, id: "srd521:dwarf", name: "Enano", size: "medium", speed: 30 },
  { ...SPECIES_2024, id: "srd521:elf", name: "Elfo", size: "medium", speed: 30 },
  { ...SPECIES_2024, id: "srd521:gnome", name: "Gnomo", size: "small", speed: 30 },
  { ...SPECIES_2024, id: "srd521:goliath", name: "Goliat", size: "medium", speed: 35 },
  { ...SPECIES_2024, id: "srd521:halfling", name: "Mediano", size: "small", speed: 30 },
  { ...SPECIES_2024, id: "srd521:human", name: "Humano", size: "mediumOrSmall", speed: 30 },
  { ...SPECIES_2024, id: "srd521:orc", name: "Orco", size: "medium", speed: 30 },
  { ...SPECIES_2024, id: "srd521:tiefling", name: "Tiefling", size: "mediumOrSmall", speed: 30 },
];
