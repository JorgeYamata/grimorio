// Datos de prueba para el prototipo (Etapa 2).
// En la Etapa 3 se reemplazan por personajes guardados en la base de datos.

export type Edition = "2014" | "2024";
export type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";

export interface MockCharacter {
  id: string;
  name: string;
  edition: Edition;
  className: string;
  species: string;
  level: number;
  abilityScores: Record<Ability, number>; // solo la puntuación; el modificador se calcula
}

export const abilityLabels: Record<Ability, { short: string; long: string }> = {
  str: { short: "FUE", long: "Fuerza" },
  dex: { short: "DES", long: "Destreza" },
  con: { short: "CON", long: "Constitución" },
  int: { short: "INT", long: "Inteligencia" },
  wis: { short: "SAB", long: "Sabiduría" },
  cha: { short: "CAR", long: "Carisma" },
};

export const mockCharacters: MockCharacter[] = [
  {
    id: "1",
    name: "Elara Vientoalto",
    edition: "2024",
    className: "Maga",
    species: "Elfa",
    level: 5,
    abilityScores: { str: 8, dex: 14, con: 13, int: 17, wis: 12, cha: 10 },
  },
  {
    id: "2",
    name: "Brannok Martillohondo",
    edition: "2014",
    className: "Guerrero",
    species: "Enano",
    level: 3,
    abilityScores: { str: 16, dex: 12, con: 15, int: 9, wis: 13, cha: 8 },
  },
  {
    id: "3",
    name: "Sira de las Cenizas",
    edition: "2014",
    className: "Bruja",
    species: "Tiefling",
    level: 9,
    abilityScores: { str: 8, dex: 14, con: 14, int: 11, wis: 10, cha: 18 },
  },
];

export function findMockCharacter(id: string): MockCharacter | undefined {
  return mockCharacters.find((character) => character.id === id);
}