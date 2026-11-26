import type { ProficiencyLevel } from "../../models/character";

const multipliers: Record<ProficiencyLevel, number> = {
  none: 0,
  half: 0.5,
  proficient: 1,
  expertise: 2,
};

// Cuánto suma la competencia a una prueba. La media competencia se redondea hacia abajo.
export function proficiencyContribution(level: ProficiencyLevel, proficiencyBonus: number): number {
  return Math.floor(proficiencyBonus * multipliers[level]);
}