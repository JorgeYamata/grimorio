import type { Ability, Character } from "../../models/character";
import { classLevel, hasSrdSubclass } from "./classCombat";

// Más rasgos de clase del SRD que cambian números de la hoja:
// Polivalente (bardo), Atleta excepcional (Campeón), competencias en salvaciones de nivel alto,
// los aumentos de característica de nivel 20, Abrasar/Destruir muertos vivientes y Arma sagrada.

type ClassSource = Pick<Character, "classes" | "edition">;

// Medio bonificador a pruebas sin competencia: Polivalente (bardo 2, redondeando abajo) y
// Atleta excepcional del Campeón 2014 (nivel 7, FUE/DES/CON, redondeando arriba).
export function halfProficiency(character: ClassSource, ability: Ability, proficiencyBonus: number): number {
  let best = 0;
  if (classLevel(character, "bard") >= 2) best = Math.floor(proficiencyBonus / 2);
  if (
    character.edition === "2014" &&
    classLevel(character, "fighter") >= 7 &&
    hasSrdSubclass(character, "fighter") &&
    ["str", "dex", "con"].includes(ability)
  )
    best = Math.max(best, Math.ceil(proficiencyBonus / 2));
  return best;
}

// Salvaciones con competencia por rasgos de nivel alto: Alma de diamante / Superviviente disciplinado
// (monje 14: todas) y Mente escurridiza (pícaro 15: SAB; en 2024 también CAR).
export function classSaveProficiencies(character: ClassSource): Ability[] {
  if (classLevel(character, "monk") >= 14) return ["str", "dex", "con", "int", "wis", "cha"];
  if (classLevel(character, "rogue") >= 15) return character.edition === "2024" ? ["wis", "cha"] : ["wis"];
  return [];
}

// Aumentos de nivel 20: Campeón primigenio (bárbaro: FUE y CON +4, máximo 24 en 2014 y 25 en 2024)
// y Cuerpo y mente (monje 2024: DES y SAB +4, máximo 25).
export function capstoneIncreases(character: ClassSource): { ability: Ability; amount: number; max: number }[] {
  const result: { ability: Ability; amount: number; max: number }[] = [];
  if (classLevel(character, "barbarian") >= 20) {
    const max = character.edition === "2024" ? 25 : 24;
    result.push({ ability: "str", amount: 4, max }, { ability: "con", amount: 4, max });
  }
  if (character.edition === "2024" && classLevel(character, "monk") >= 20) {
    result.push({ ability: "dex", amount: 4, max: 25 }, { ability: "wis", amount: 4, max: 25 });
  }
  return result;
}

// Expulsar muertos vivientes, mejorado: Abrasar (clérigo 2024 nivel 5: SAB d8 radiantes, mínimo 1d8)
// o Destruir (clérigo 2014: se destruyen los de VD hasta 1/2, 1, 2, 3 o 4 según el nivel).
export function turnUndeadExtra(
  character: ClassSource,
  wisdomMod: number,
): { dice: string | null; note: string | null } {
  const cleric = classLevel(character, "cleric");
  if (character.edition === "2024") {
    return cleric >= 5
      ? { dice: `${Math.max(1, wisdomMod)}d8`, note: "Abrasar muertos vivientes (radiante)" }
      : { dice: null, note: null };
  }
  const cr =
    cleric >= 17 ? "4" : cleric >= 14 ? "3" : cleric >= 11 ? "2" : cleric >= 8 ? "1" : cleric >= 5 ? "1/2" : null;
  return {
    dice: null,
    note: cr ? `Destruir muertos vivientes: los de VD ${cr} o menos que fallen se destruyen` : null,
  };
}

// Arma sagrada (Juramento de devoción, nivel 3): con Canalizar divinidad, tu CAR (mínimo +1) a los ataques.
export const hasSacredWeapon = (character: ClassSource) =>
  classLevel(character, "paladin") >= 3 && hasSrdSubclass(character, "paladin");

export function sacredWeaponBonus(
  character: ClassSource & { combat: Pick<Character["combat"], "sacredWeapon"> },
  charismaMod: number,
): number {
  return hasSacredWeapon(character) && character.combat.sacredWeapon ? Math.max(1, charismaMod) : 0;
}
