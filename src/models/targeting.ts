// A quién ataca un enemigo cuando el DM lo deja al azar: un dado repartido entre los objetivos.
// Ej.: 4 jugadores → 1d8 (1–2, 3–4, 5–6, 7–8). Con 2 → 1d6, nones y pares.

export interface TargetRange {
  index: number; // posición del objetivo en la lista
  from: number;
  to: number;
}

export interface TargetPlan {
  sides: number;
  parity: boolean; // dos objetivos: nones para el primero, pares para el segundo
  ranges: TargetRange[];
}

const STANDARD_DICE = [4, 6, 8, 10, 12, 20];

// El dado más chico de los de siempre que se reparte parejo (de preferencia 2 caras o más para cada uno).
export function targetPlan(count: number): TargetPlan | null {
  if (count < 2) return null;
  if (count === 2) {
    return { sides: 6, parity: true, ranges: [] };
  }
  const even = (size: number) => size % count === 0;
  const sides =
    STANDARD_DICE.find((size) => even(size) && size >= count * 2) ??
    STANDARD_DICE.find((size) => even(size) && size >= count) ??
    count; // sin dado parejo (7, 9, 11…): un dado de tantas caras como objetivos
  const each = sides / count;
  return {
    sides,
    parity: false,
    ranges: Array.from({ length: count }, (_, index) => ({
      index,
      from: index * each + 1,
      to: (index + 1) * each,
    })),
  };
}

export function targetForRoll(plan: TargetPlan, value: number): number {
  if (plan.parity) return value % 2 === 1 ? 0 : 1;
  return plan.ranges.find((range) => value >= range.from && value <= range.to)?.index ?? 0;
}

export function rangeLabel(plan: TargetPlan, index: number): string {
  if (plan.parity) return index === 0 ? "Nones" : "Pares";
  const range = plan.ranges[index];
  return range.from === range.to ? `${range.from}` : `${range.from}–${range.to}`;
}

// ¿Impacta? El 20 natural siempre impacta y el 1 natural siempre falla.
export function attackHits(total: number, natural: number | null, armorClass: number): boolean {
  if (natural === 20) return true;
  if (natural === 1) return false;
  return total >= armorClass;
}

// Resultado de un ataque contra una criatura. La CA puede no saberse (una criatura que no es del bestiario).
// critOn: desde qué número es crítico (20; 19 o 18 con Crítico mejorado).
export type AttackOutcome = "critical" | "hit" | "miss" | "fumble" | "unknown";

export function attackOutcome(
  total: number,
  natural: number | null,
  armorClass: number | null,
  critOn = 20,
): AttackOutcome {
  if (natural !== null && natural >= critOn) return "critical";
  if (natural === 1) return "fumble";
  if (armorClass === null) return "unknown";
  return total >= armorClass ? "hit" : "miss";
}
