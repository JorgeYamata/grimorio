// Calcula el modificador de una puntuación de característica.
// Regla igual en 2014 y 2024: (puntuación - 10) / 2, redondeando hacia abajo.
export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}