// Ganar inspiración nunca supera el máximo (1 por reglas; más si la mesa lo permite).
export function gainInspiration(current: number, max: number): number {
  return Math.min(max, current + 1);
}

// Gastar inspiración nunca baja de 0.
export function spendInspiration(current: number): number {
  return Math.max(0, current - 1);
}