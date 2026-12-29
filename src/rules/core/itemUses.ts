import type { InventoryItem, ItemUse } from "../../models/character";
import { parseFormula } from "../dice";

// Usar un objeto con cargas (varitas) o un consumible (pociones): qué se tira y qué se gasta.

// "3d4+3" con 2 cargas extra de "1d4+1" → "5d4+5".
export function scaledDice(base: string, perCharge: string | null, extraCharges: number): string {
  const counts = new Map<number, number>();
  let modifier = 0;
  const add = (formula: string, times: number) => {
    const parsed = parseFormula(formula);
    for (const term of parsed.terms)
      counts.set(term.sides, (counts.get(term.sides) ?? 0) + term.count * term.sign * times);
    modifier += parsed.modifier * times;
  };
  add(base, 1);
  if (perCharge && extraCharges > 0) add(perCharge, extraCharges);
  const dice = [...counts.entries()]
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[0] - a[0])
    .map(([sides, count]) => `${count}d${sides}`)
    .join("+");
  return modifier === 0 ? dice : `${dice}${modifier > 0 ? "+" : ""}${modifier}`;
}

// Cuántas cargas se pueden gastar en este uso (para el selector): desde su costo hasta las que queden.
export function chargeOptions(item: Pick<InventoryItem, "charges">, use: ItemUse): number[] {
  if (!item.charges || use.cost === 0) return [use.cost];
  if (item.charges.current < use.cost) return [];
  const most = use.perCharge ? item.charges.current : use.cost;
  return Array.from({ length: most - use.cost + 1 }, (_, index) => use.cost + index);
}

// Gasta: las cargas si el objeto tiene, si no una unidad (pociones). Devuelve null si no alcanza.
export function spendUse(item: InventoryItem, charges: number): InventoryItem | null {
  if (item.charges) {
    if (item.charges.current < charges) return null;
    return { ...item, charges: { ...item.charges, current: item.charges.current - charges } };
  }
  if (item.quantity < 1) return null;
  return { ...item, quantity: item.quantity - 1 };
}

// Recarga al amanecer con lo que salió en los dados (sin pasar del máximo).
export function recharge(item: InventoryItem, rolled: number): InventoryItem {
  if (!item.charges) return item;
  return { ...item, charges: { ...item.charges, current: Math.min(item.charges.max, item.charges.current + rolled) } };
}
