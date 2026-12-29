import type { InventoryItem, ItemCategory, ItemEffect, ItemUse } from "../../models/character";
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
  category?: ItemCategory; // "magic" si no se indica; las pociones son consumibles
  charges?: number; // cargas máximas (varitas)
  rechargeDice?: string; // cargas que recupera al amanecer
  uses?: ItemUse[]; // botones de uso
}

const wandUse = (label: string, dice: string, perCharge: string, extra: Partial<ItemUse> = {}): ItemUse => ({
  label,
  cost: 1,
  dice,
  perCharge,
  kind: "damage",
  damageType: null,
  save: null,
  ...extra,
});
const potion = (id: string, name: string, dice: string): MagicItemDefinition => ({
  id,
  name,
  requiresAttunement: false,
  weight: 0.5,
  category: "consumable",
  description: `Recuperas ${dice} puntos de golpe al beberla.`,
  effects: [],
  uses: [{ label: "Beber", cost: 0, dice, perCharge: null, kind: "healing", damageType: null, save: null }],
});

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

// Objetos con cargas o de un solo uso.
MAGIC_ITEMS.push(
  {
    id: "stone-of-good-luck",
    name: "Piedra de la suerte",
    requiresAttunement: true,
    weight: 0,
    description: "+1 a las pruebas de característica y a las tiradas de salvación.",
    effects: [bonus("check", 1), bonus("save", 1)],
  },
  {
    id: "ioun-stone-protection",
    name: "Piedra Ioun de protección",
    requiresAttunement: true,
    weight: 0,
    description: "Orbita tu cabeza: +1 a la CA.",
    effects: [bonus("ac", 1)],
  },
  {
    id: "wand-of-magic-missiles",
    name: "Varita de proyectiles mágicos",
    requiresAttunement: false,
    weight: 1,
    description:
      "7 cargas. Lanza Proyectil mágico: 1 carga son 3 dardos, cada carga de más agrega uno. Recupera 1d6+1 al amanecer.",
    effects: [],
    charges: 7,
    rechargeDice: "1d6+1",
    uses: [wandUse("Proyectil mágico", "3d4+3", "1d4+1", { damageType: "force" })],
  },
  {
    id: "wand-of-fireballs",
    name: "Varita de bolas de fuego",
    requiresAttunement: true,
    weight: 1,
    description:
      "7 cargas (sintonía con un lanzador). Bola de fuego: 8d6, +1d6 por carga de más; salvación de DES CD 15, mitad si la supera. Recupera 1d6+1 al amanecer.",
    effects: [],
    charges: 7,
    rechargeDice: "1d6+1",
    uses: [
      wandUse("Bola de fuego", "8d6", "1d6", { damageType: "fire", save: { ability: "dex", dc: 15, half: true } }),
    ],
  },
  {
    id: "wand-of-lightning-bolts",
    name: "Varita de relámpagos",
    requiresAttunement: true,
    weight: 1,
    description:
      "7 cargas (sintonía con un lanzador). Relámpago: 8d6, +1d6 por carga de más; salvación de DES CD 15, mitad si la supera. Recupera 1d6+1 al amanecer.",
    effects: [],
    charges: 7,
    rechargeDice: "1d6+1",
    uses: [
      wandUse("Relámpago", "8d6", "1d6", { damageType: "lightning", save: { ability: "dex", dc: 15, half: true } }),
    ],
  },
  potion("potion-of-healing", "Poción de curación", "2d4+2"),
  potion("potion-of-greater-healing", "Poción de curación mayor", "4d4+4"),
  potion("potion-of-superior-healing", "Poción de curación superior", "8d4+8"),
  potion("potion-of-supreme-healing", "Poción de curación suprema", "10d4+20"),
);

export function findMagicItem(id: string): MagicItemDefinition | undefined {
  return MAGIC_ITEMS.find((item) => item.id === id);
}

// Un objeto del catálogo, listo para el inventario.
export function createMagicItem(definition: MagicItemDefinition): InventoryItem {
  return {
    ...createInventoryItem(definition.name, definition.category ?? "magic"),
    weight: definition.weight,
    description: definition.description,
    requiresAttunement: definition.requiresAttunement,
    effects: definition.effects.map((effect) => ({ ...effect })),
    equipped: !definition.requiresAttunement && definition.effects.length > 0,
    charges: definition.charges ? { current: definition.charges, max: definition.charges } : null,
    rechargeDice: definition.rechargeDice ?? null,
    uses: (definition.uses ?? []).map((use) => ({ ...use })),
  };
}
