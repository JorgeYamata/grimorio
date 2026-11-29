import type { CharacterClass, Edition } from "../../models/character";

type CasterClass = Pick<CharacterClass, "casterType" | "level">;

// Tabla general de espacios de conjuro por nivel de lanzador (igual en 2014 y 2024).
// Cada fila: espacios de nivel 1, 2, 3… Fila 0 = sin conjuros.
const FULL_CASTER_SLOTS: number[][] = [
  [],
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

// Siempre devuelve 9 posiciones (niveles de conjuro 1 a 9), con 0 donde no hay espacios.
function toNineLevels(slots: number[]): number[] {
  return Array.from({ length: 9 }, (_, index) => slots[index] ?? 0);
}

export function slotsForCasterLevel(casterLevel: number): number[] {
  const level = Math.min(20, Math.max(0, casterLevel));
  return toNineLevels(FULL_CASTER_SLOTS[level]);
}

// Nivel de lanzador de una sola clase, usando su propia tabla.
export function singleClassCasterLevel(casterClass: CasterClass, edition: Edition): number {
  switch (casterClass.casterType) {
    case "full":
      return casterClass.level;
    case "half":
      // 2014: paladín y explorador lanzan conjuros desde nivel 2. 2024: desde nivel 1.
      if (edition === "2014" && casterClass.level < 2) return 0;
      return Math.ceil(casterClass.level / 2);
    case "third":
      // Caballero arcano y embaucador arcano: desde nivel 3.
      if (casterClass.level < 3) return 0;
      return Math.ceil(casterClass.level / 3);
    default:
      return 0; // "none" y "pact" (el brujo tiene su propia tabla)
  }
}

// Nivel de lanzador combinado en multiclase.
// Medio lanzador: 2014 redondea hacia abajo, 2024 hacia arriba. Un tercio: hacia abajo en ambas.
export function multiclassCasterLevel(classes: CasterClass[], edition: Edition): number {
  return classes.reduce((sum, casterClass) => {
    if (casterClass.casterType === "full") return sum + casterClass.level;
    if (casterClass.casterType === "half") {
      const half = casterClass.level / 2;
      return sum + (edition === "2024" ? Math.ceil(half) : Math.floor(half));
    }
    if (casterClass.casterType === "third") return sum + Math.floor(casterClass.level / 3);
    return sum;
  }, 0);
}

// Espacios de conjuro normales (sin contar la magia de pacto del brujo).
// Con una sola clase lanzadora se usa su propia tabla; con varias, la regla de multiclase.
export function spellSlots(classes: CasterClass[], edition: Edition): number[] {
  const casters = classes.filter(
    (casterClass) =>
      casterClass.casterType === "full" || casterClass.casterType === "half" || casterClass.casterType === "third",
  );

  if (casters.length === 0) return toNineLevels([]);
  if (casters.length === 1) return slotsForCasterLevel(singleClassCasterLevel(casters[0], edition));
  return slotsForCasterLevel(multiclassCasterLevel(casters, edition));
}

// Magia de pacto del brujo: pocos espacios, todos del mismo nivel. Igual en 2014 y 2024.
export function pactSlots(classes: CasterClass[]): { count: number; level: number } {
  const warlockLevel = classes
    .filter((casterClass) => casterClass.casterType === "pact")
    .reduce((sum, casterClass) => sum + casterClass.level, 0);

  if (warlockLevel === 0) return { count: 0, level: 0 };

  let count = 4;
  if (warlockLevel === 1) count = 1;
  else if (warlockLevel < 11) count = 2;
  else if (warlockLevel < 17) count = 3;

  return { count, level: Math.min(5, Math.ceil(warlockLevel / 2)) };
}

// CD de salvación de conjuros = 8 + modificador de la característica + competencia.
export function spellSaveDc(abilityModifier: number, proficiencyBonus: number): number {
  return 8 + abilityModifier + proficiencyBonus;
}

// Bonificador de ataque de conjuros = modificador de la característica + competencia.
export function spellAttackBonus(abilityModifier: number, proficiencyBonus: number): number {
  return abilityModifier + proficiencyBonus;
}