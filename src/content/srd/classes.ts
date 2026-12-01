import type { Ability, CasterType, Edition, HitDie } from "../../models/character";

export interface ClassDefinition {
  id: string; // igual en ambas ediciones: "cleric", "wizard"…
  edition: Edition;
  source: string;
  name: string;
  hitDie: HitDie;
  savingThrows: [Ability, Ability];
  casterType: CasterType;
  spellAbility: Ability | null;
  subclassLevel: number; // nivel en que se elige la subclase
  srdSubclass: string; // la subclase que incluye el SRD
  // Característica principal, usada para los requisitos de multiclase (13 o más).
  // "all": todas las listadas · "any": basta con una (guerrero: Fuerza o Destreza).
  primaryAbilities: { mode: "all" | "any"; abilities: Ability[] };
  asiLevels: number[]; // niveles con Mejora de característica (o dote)
  // Defensa sin armadura: CA = 10 + DES + esta característica, sin armadura puesta.
  unarmoredDefense: { ability: Ability; allowsShield: boolean } | null;
}

type ClassData = Omit<ClassDefinition, "edition" | "source" | "subclassLevel" | "srdSubclass">;

const STANDARD_ASI = [4, 8, 12, 16, 19];

// Crea la versión 2014 (SRD 5.1) y 2024 (SRD 5.2.1) de una clase.
// Lo que cambia entre ediciones se indica por separado.
function bothEditions(
  data: ClassData,
  subclassLevel: { "2014": number; "2024": number },
  srdSubclass: { "2014": string; "2024": string },
): ClassDefinition[] {
  return [
    { ...data, edition: "2014", source: "SRD 5.1", subclassLevel: subclassLevel["2014"], srdSubclass: srdSubclass["2014"] },
    { ...data, edition: "2024", source: "SRD 5.2.1", subclassLevel: subclassLevel["2024"], srdSubclass: srdSubclass["2024"] },
  ];
}

// En 2024 todas las clases eligen subclase en el nivel 3.
export const CLASSES: ClassDefinition[] = [
  ...bothEditions(
    {
      id: "barbarian",
      name: "Bárbaro",
      hitDie: 12,
      savingThrows: ["str", "con"],
      casterType: "none",
      spellAbility: null,
      primaryAbilities: { mode: "all", abilities: ["str"] },
      asiLevels: STANDARD_ASI,
      unarmoredDefense: { ability: "con", allowsShield: true },
    },
    { "2014": 3, "2024": 3 },
    { "2014": "Senda del Berserker", "2024": "Senda del Berserker" },
  ),
  ...bothEditions(
    {
      id: "bard",
      name: "Bardo",
      hitDie: 8,
      savingThrows: ["dex", "cha"],
      casterType: "full",
      spellAbility: "cha",
      primaryAbilities: { mode: "all", abilities: ["cha"] },
      asiLevels: STANDARD_ASI,
      unarmoredDefense: null,
    },
    { "2014": 3, "2024": 3 },
    { "2014": "Colegio del Conocimiento", "2024": "Colegio del Conocimiento" },
  ),
  ...bothEditions(
    {
      id: "cleric",
      name: "Clérigo",
      hitDie: 8,
      savingThrows: ["wis", "cha"],
      casterType: "full",
      spellAbility: "wis",
      primaryAbilities: { mode: "all", abilities: ["wis"] },
      asiLevels: STANDARD_ASI,
      unarmoredDefense: null,
    },
    { "2014": 1, "2024": 3 },
    { "2014": "Dominio de la Vida", "2024": "Dominio de la Vida" },
  ),
  ...bothEditions(
    {
      id: "druid",
      name: "Druida",
      hitDie: 8,
      savingThrows: ["int", "wis"],
      casterType: "full",
      spellAbility: "wis",
      primaryAbilities: { mode: "all", abilities: ["wis"] },
      asiLevels: STANDARD_ASI,
      unarmoredDefense: null,
    },
    { "2014": 2, "2024": 3 },
    { "2014": "Círculo de la Tierra", "2024": "Círculo de la Tierra" },
  ),
  ...bothEditions(
    {
      id: "fighter",
      name: "Guerrero",
      hitDie: 10,
      savingThrows: ["str", "con"],
      casterType: "none",
      spellAbility: null,
      primaryAbilities: { mode: "any", abilities: ["str", "dex"] },
      asiLevels: [4, 6, 8, 12, 14, 16, 19],
      unarmoredDefense: null,
    },
    { "2014": 3, "2024": 3 },
    { "2014": "Campeón", "2024": "Campeón" },
  ),
  ...bothEditions(
    {
      id: "monk",
      name: "Monje",
      hitDie: 8,
      savingThrows: ["str", "dex"],
      casterType: "none",
      spellAbility: null,
      primaryAbilities: { mode: "all", abilities: ["dex", "wis"] },
      asiLevels: STANDARD_ASI,
      unarmoredDefense: { ability: "wis", allowsShield: false },
    },
    { "2014": 3, "2024": 3 },
    { "2014": "Camino de la Mano Abierta", "2024": "Guerrero de la Mano Abierta" },
  ),
  ...bothEditions(
    {
      id: "paladin",
      name: "Paladín",
      hitDie: 10,
      savingThrows: ["wis", "cha"],
      casterType: "half",
      spellAbility: "cha",
      primaryAbilities: { mode: "all", abilities: ["str", "cha"] },
      asiLevels: STANDARD_ASI,
      unarmoredDefense: null,
    },
    { "2014": 3, "2024": 3 },
    { "2014": "Juramento de Devoción", "2024": "Juramento de Devoción" },
  ),
  ...bothEditions(
    {
      id: "ranger",
      name: "Explorador",
      hitDie: 10,
      savingThrows: ["str", "dex"],
      casterType: "half",
      spellAbility: "wis",
      primaryAbilities: { mode: "all", abilities: ["dex", "wis"] },
      asiLevels: STANDARD_ASI,
      unarmoredDefense: null,
    },
    { "2014": 3, "2024": 3 },
    { "2014": "Cazador", "2024": "Cazador" },
  ),
  ...bothEditions(
    {
      id: "rogue",
      name: "Pícaro",
      hitDie: 8,
      savingThrows: ["dex", "int"],
      casterType: "none",
      spellAbility: null,
      primaryAbilities: { mode: "all", abilities: ["dex"] },
      asiLevels: [4, 8, 10, 12, 16, 19],
      unarmoredDefense: null,
    },
    { "2014": 3, "2024": 3 },
    { "2014": "Ladrón", "2024": "Ladrón" },
  ),
  ...bothEditions(
    {
      id: "sorcerer",
      name: "Hechicero",
      hitDie: 6,
      savingThrows: ["con", "cha"],
      casterType: "full",
      spellAbility: "cha",
      primaryAbilities: { mode: "all", abilities: ["cha"] },
      asiLevels: STANDARD_ASI,
      unarmoredDefense: null,
    },
    { "2014": 1, "2024": 3 },
    { "2014": "Linaje dracónico", "2024": "Hechicería dracónica" },
  ),
  ...bothEditions(
    {
      id: "warlock",
      name: "Brujo",
      hitDie: 8,
      savingThrows: ["wis", "cha"],
      casterType: "pact",
      spellAbility: "cha",
      primaryAbilities: { mode: "all", abilities: ["cha"] },
      asiLevels: STANDARD_ASI,
      unarmoredDefense: null,
    },
    { "2014": 1, "2024": 3 },
    { "2014": "El Infernal", "2024": "Patrón Infernal" },
  ),
  ...bothEditions(
    {
      id: "wizard",
      name: "Mago",
      hitDie: 6,
      savingThrows: ["int", "wis"],
      casterType: "full",
      spellAbility: "int",
      primaryAbilities: { mode: "all", abilities: ["int"] },
      asiLevels: STANDARD_ASI,
      unarmoredDefense: null,
    },
    { "2014": 2, "2024": 3 },
    { "2014": "Escuela de Evocación", "2024": "Evocador" },
  ),
];
