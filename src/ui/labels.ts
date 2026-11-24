import { totalLevel, type Ability, type Character } from "../models/character";

export const abilityLabels: Record<Ability, { short: string; long: string }> = {
  str: { short: "FUE", long: "Fuerza" },
  dex: { short: "DES", long: "Destreza" },
  con: { short: "CON", long: "Constitución" },
  int: { short: "INT", long: "Inteligencia" },
  wis: { short: "SAB", long: "Sabiduría" },
  cha: { short: "CAR", long: "Carisma" },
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