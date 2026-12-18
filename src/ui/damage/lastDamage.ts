import type { ShownRoll } from "../../models/tableRoll";

// La última tirada de daño del jugador ("Daño de Espada larga", "Crítico de…", "Bola de fuego (nivel 3): daño…"),
// para proponerla al dañar a una criatura. Solo si es de los últimos 10 minutos.
const DAMAGE_LABEL = /^(Daño de |Crítico de )|: daño/;

export interface LastDamage {
  amount: number;
  label: string;
}

export function lastDamageRoll(history: ShownRoll[], now = Date.now()): LastDamage | null {
  const roll = history.find((entry) => entry.mine && DAMAGE_LABEL.test(entry.label));
  if (!roll || now - new Date(roll.at).getTime() > 10 * 60 * 1000) return null;
  const label = roll.label
    .replace(/^Daño de /, "")
    .replace(/^Crítico de (.*)$/, "$1 (crítico)")
    .replace(/: daño.*$/, "");
  return { amount: roll.result.total, label };
}
