import type { Currency, EncumbranceRule, InventoryItem } from "../../models/character";

export interface ArmorClassResult {
  value: number;
  warnings: string[];
  stealthDisadvantage: boolean;
  armored: boolean; // lleva una armadura equipada
  shield: boolean; // lleva un escudo equipado
}

export type EncumbranceStatus = "ok" | "encumbered" | "heavilyEncumbered" | "overCapacity";

export interface LoadResult {
  status: EncumbranceStatus;
  capacity: number | null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

// Clase de Armadura. Igual en 2014 y 2024:
// sin armadura = 10 + DES · ligera = base + DES · intermedia = base + DES (máx. +2) · pesada = base.
// Después se suman los bonificadores de los objetos equipados (un solo escudo) y el extra manual.
export function computeArmorClass(inventory: InventoryItem[], dexModifier: number, miscBonus: number): ArmorClassResult {
  const equipped = inventory.filter((item) => item.equipped && item.quantity > 0);
  const armors = equipped.filter((item) => item.category === "armor" && item.armor !== null);
  const shields = equipped.filter((item) => item.category === "shield");
  const warnings: string[] = [];

  if (armors.length > 1) warnings.push("Hay más de una armadura equipada; se usa la primera.");
  if (shields.length > 1) warnings.push("Solo se puede usar un escudo a la vez; se usa el primero.");

  const armor = armors.length > 0 ? armors[0].armor : null;

  let base: number;
  if (armor === null) {
    base = 10 + dexModifier;
  } else if (armor.type === "light") {
    base = armor.baseAc + dexModifier;
  } else if (armor.type === "medium") {
    base = armor.baseAc + Math.min(dexModifier, 2);
  } else {
    base = armor.baseAc;
  }

  const bonusItems = [...equipped.filter((item) => item.category !== "shield"), ...shields.slice(0, 1)];
  const bonuses = bonusItems.reduce((sum, item) => sum + item.acBonus, 0);

  return {
    value: base + bonuses + miscBonus,
    warnings,
    stealthDisadvantage: armor?.stealthDisadvantage ?? false,
    armored: armor !== null,
    shield: shields.length > 0,
  };
}

export function coinCount(currency: Currency): number {
  return currency.cp + currency.sp + currency.ep + currency.gp + currency.pp;
}

// Peso total en libras: objetos × cantidad, más las monedas (50 monedas pesan 1 lb).
export function totalWeight(inventory: InventoryItem[], currency: Currency): number {
  const itemsWeight = inventory.reduce((sum, item) => sum + item.quantity * item.weight, 0);
  return round2(itemsWeight + coinCount(currency) / 50);
}

// Capacidad de carga para criaturas Medianas o Pequeñas.
export function encumbrance(rule: EncumbranceRule, strengthScore: number, weight: number): LoadResult {
  if (rule === "off") {
    return { status: "ok", capacity: null };
  }

  const capacity = strengthScore * 15;
  if (weight > capacity) {
    return { status: "overCapacity", capacity };
  }

  if (rule === "variant") {
    if (weight > strengthScore * 10) return { status: "heavilyEncumbered", capacity };
    if (weight > strengthScore * 5) return { status: "encumbered", capacity };
  }

  return { status: "ok", capacity };
}

// Valor total de las monedas expresado en piezas de oro.
export function currencyInGold(currency: Currency): number {
  return round2(currency.cp / 100 + currency.sp / 10 + currency.ep / 2 + currency.gp + currency.pp * 10);
}