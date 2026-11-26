// Las 14 condiciones. Son las mismas en 2014 y 2024; el agotamiento se maneja aparte.
export const CONDITIONS = [
  "blinded",
  "charmed",
  "deafened",
  "frightened",
  "grappled",
  "incapacitated",
  "invisible",
  "paralyzed",
  "petrified",
  "poisoned",
  "prone",
  "restrained",
  "stunned",
  "unconscious",
] as const;

export type ConditionId = (typeof CONDITIONS)[number];

export function toggleCondition(conditions: string[], id: string): string[] {
  return conditions.includes(id) ? conditions.filter((condition) => condition !== id) : [...conditions, id];
}