// Bonificador por competencia según el nivel total del personaje.
// Regla igual en 2014 y 2024: +2 en niveles 1–4 y sube 1 cada 4 niveles.
// En multiclase se usa el nivel total (suma de todas las clases).
export function proficiencyBonus(level: number): number {
  if (!Number.isInteger(level) || level < 1) {
    throw new Error(`Nivel inválido: ${level}. Debe ser un entero mayor o igual a 1.`);
  }
  return 2 + Math.floor((level - 1) / 4);
}