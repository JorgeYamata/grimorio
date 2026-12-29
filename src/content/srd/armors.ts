import type { ArmorType, InventoryItem } from "../../models/character";
import { createInventoryItem } from "../../models/inventory";

// Armaduras y escudo del SRD (iguales en 2014 y 2024). La Fuerza mínima de las pesadas va en las propiedades.

export interface ArmorDefinition {
  id: string;
  name: string;
  type: ArmorType | "shield";
  baseAc: number; // escudo: lo que suma (2)
  stealthDisadvantage: boolean;
  strength: number | null; // Fuerza mínima (armaduras pesadas)
  weight: number;
  cost: number; // po
}

export const ARMORS: ArmorDefinition[] = [
  {
    id: "padded",
    name: "Acolchada",
    type: "light",
    baseAc: 11,
    stealthDisadvantage: true,
    strength: null,
    weight: 8,
    cost: 5,
  },
  {
    id: "leather",
    name: "Cuero",
    type: "light",
    baseAc: 11,
    stealthDisadvantage: false,
    strength: null,
    weight: 10,
    cost: 10,
  },
  {
    id: "studded-leather",
    name: "Cuero tachonado",
    type: "light",
    baseAc: 12,
    stealthDisadvantage: false,
    strength: null,
    weight: 13,
    cost: 45,
  },
  {
    id: "hide",
    name: "Pieles",
    type: "medium",
    baseAc: 12,
    stealthDisadvantage: false,
    strength: null,
    weight: 12,
    cost: 10,
  },
  {
    id: "chain-shirt",
    name: "Camisote de mallas",
    type: "medium",
    baseAc: 13,
    stealthDisadvantage: false,
    strength: null,
    weight: 20,
    cost: 50,
  },
  {
    id: "scale-mail",
    name: "Cota de escamas",
    type: "medium",
    baseAc: 14,
    stealthDisadvantage: true,
    strength: null,
    weight: 45,
    cost: 50,
  },
  {
    id: "breastplate",
    name: "Coraza",
    type: "medium",
    baseAc: 14,
    stealthDisadvantage: false,
    strength: null,
    weight: 20,
    cost: 400,
  },
  {
    id: "half-plate",
    name: "Semiplacas",
    type: "medium",
    baseAc: 15,
    stealthDisadvantage: true,
    strength: null,
    weight: 40,
    cost: 750,
  },
  {
    id: "ring-mail",
    name: "Cota de anillas",
    type: "heavy",
    baseAc: 14,
    stealthDisadvantage: true,
    strength: null,
    weight: 40,
    cost: 30,
  },
  {
    id: "chain-mail",
    name: "Cota de mallas",
    type: "heavy",
    baseAc: 16,
    stealthDisadvantage: true,
    strength: 13,
    weight: 55,
    cost: 75,
  },
  {
    id: "splint",
    name: "Bandas",
    type: "heavy",
    baseAc: 17,
    stealthDisadvantage: true,
    strength: 15,
    weight: 60,
    cost: 200,
  },
  {
    id: "plate",
    name: "Placas",
    type: "heavy",
    baseAc: 18,
    stealthDisadvantage: true,
    strength: 15,
    weight: 65,
    cost: 1500,
  },
  {
    id: "shield",
    name: "Escudo",
    type: "shield",
    baseAc: 2,
    stealthDisadvantage: false,
    strength: null,
    weight: 6,
    cost: 10,
  },
];

export function findArmor(id: string): ArmorDefinition | undefined {
  return ARMORS.find((armor) => armor.id === id);
}

// Armadura o escudo del catálogo, normal o mágico (+1, +2, +3 a la CA).
export function createArmorItem(definition: ArmorDefinition, bonus = 0): InventoryItem {
  const name = `${definition.name}${bonus > 0 ? ` +${bonus}` : ""}`;
  const base = {
    ...createInventoryItem(name, definition.type === "shield" ? "shield" : "armor"),
    weight: definition.weight,
  };
  const value = bonus > 0 ? 0 : definition.cost;
  if (definition.type === "shield") return { ...base, value, acBonus: definition.baseAc + bonus };
  return {
    ...base,
    value,
    properties: definition.strength ? `Fuerza ${definition.strength}` : "",
    armor: { type: definition.type, baseAc: definition.baseAc, stealthDisadvantage: definition.stealthDisadvantage },
    acBonus: bonus,
  };
}
