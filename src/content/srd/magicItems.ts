import type { InventoryItem, ItemEffect } from "../../models/character";
import { createInventoryItem } from "../../models/inventory";

// Objetos mágicos del SRD (5.1 y 5.2.1) cuyos números la hoja calcula sola. Solo la mecánica, con
// descripciones propias. Las armas y armaduras +1/+2/+3 se hacen con los campos del arma o de la armadura.

export interface MagicItemDefinition {
  id: string;
  name: string;
  requiresAttunement: boolean;
  weight: number;
  description: string;
  effects: ItemEffect[];
}

const bonus = (
  target: Extract<ItemEffect, { kind: "bonus" }>["target"],
  value: number,
  condition: "always" | "unarmored" = "always",
): ItemEffect => ({ kind: "bonus", target, value, condition });
const setScore = (ability: "str" | "con" | "int", score: number): ItemEffect => ({ kind: "setScore", ability, score });

const belts: [string, string, number][] = [
  ["hill", "de las colinas", 21],
  ["stone", "de piedra", 23],
  ["frost", "de escarcha", 23],
  ["fire", "de fuego", 25],
  ["cloud", "de las nubes", 27],
  ["storm", "de las tormentas", 29],
];

export const MAGIC_ITEMS: MagicItemDefinition[] = [
  {
    id: "ring-of-protection",
    name: "Anillo de protección",
    requiresAttunement: true,
    weight: 0,
    description: "+1 a la CA y a las tiradas de salvación.",
    effects: [bonus("ac", 1), bonus("save", 1)],
  },
  {
    id: "cloak-of-protection",
    name: "Capa de protección",
    requiresAttunement: true,
    weight: 1,
    description: "+1 a la CA y a las tiradas de salvación.",
    effects: [bonus("ac", 1), bonus("save", 1)],
  },
  {
    id: "bracers-of-defense",
    name: "Brazales de defensa",
    requiresAttunement: true,
    weight: 1,
    description: "+2 a la CA si no llevas armadura ni escudo.",
    effects: [bonus("ac", 2, "unarmored")],
  },
  ...belts.map(([key, giant, score]) => ({
    id: `belt-of-${key}-giant-strength`,
    name: `Cinturón de fuerza de gigante ${giant}`,
    requiresAttunement: true,
    weight: 1,
    description: `Tu Fuerza pasa a ser ${score} (si ya es mayor, no cambia).`,
    effects: [setScore("str", score)],
  })),
  {
    id: "gauntlets-of-ogre-power",
    name: "Guanteletes de poder de ogro",
    requiresAttunement: true,
    weight: 2,
    description: "Tu Fuerza pasa a ser 19 (si ya es mayor, no cambia).",
    effects: [setScore("str", 19)],
  },
  {
    id: "headband-of-intellect",
    name: "Diadema del intelecto",
    requiresAttunement: true,
    weight: 1,
    description: "Tu Inteligencia pasa a ser 19 (si ya es mayor, no cambia).",
    effects: [setScore("int", 19)],
  },
  {
    id: "amulet-of-health",
    name: "Amuleto de salud",
    requiresAttunement: true,
    weight: 1,
    description: "Tu Constitución pasa a ser 19 (si ya es mayor, no cambia). Los PG máximos se ajustan solos.",
    effects: [setScore("con", 19)],
  },
  {
    id: "ring-of-resistance",
    name: "Anillo de resistencia",
    requiresAttunement: true,
    weight: 0,
    description: "Resistencia a un tipo de daño (cámbialo en Editar según la gema del anillo).",
    effects: [{ kind: "resistance", damageType: "fire" }],
  },
  {
    id: "boots-of-elvenkind",
    name: "Botas élficas",
    requiresAttunement: false,
    weight: 1,
    description: "Pasos silenciosos: ventaja en pruebas de Sigilo para moverte sin hacer ruido.",
    effects: [{ kind: "advantage", mode: "advantage", on: "check", ability: "dex", skill: "stealth" }],
  },
  {
    id: "cloak-of-elvenkind",
    name: "Capa élfica",
    requiresAttunement: true,
    weight: 1,
    description: "Con la capucha puesta: ventaja en pruebas de Sigilo para esconderte.",
    effects: [{ kind: "advantage", mode: "advantage", on: "check", ability: "dex", skill: "stealth" }],
  },
  ...[1, 2, 3].map((value) => ({
    id: `wand-of-the-war-mage-${value}`,
    name: `Varita del mago de guerra +${value}`,
    requiresAttunement: true,
    weight: 1,
    description: `+${value} a tus tiradas de ataque de conjuro.`,
    effects: [bonus("spellAttack", value)],
  })),
  ...[1, 2, 3].map((value) => ({
    id: `rod-of-the-pact-keeper-${value}`,
    name: `Vara del guardián del pacto +${value}`,
    requiresAttunement: true,
    weight: 2,
    description: `+${value} a tus tiradas de ataque de conjuro y a la CD de salvación de tus conjuros.`,
    effects: [bonus("spellAttack", value), bonus("spellDc", value)],
  })),
];

export function findMagicItem(id: string): MagicItemDefinition | undefined {
  return MAGIC_ITEMS.find((item) => item.id === id);
}

// Un objeto del catálogo, listo para el inventario.
export function createMagicItem(definition: MagicItemDefinition): InventoryItem {
  return {
    ...createInventoryItem(definition.name, "magic"),
    weight: definition.weight,
    description: definition.description,
    requiresAttunement: definition.requiresAttunement,
    effects: definition.effects.map((effect) => ({ ...effect })),
    equipped: !definition.requiresAttunement,
  };
}
