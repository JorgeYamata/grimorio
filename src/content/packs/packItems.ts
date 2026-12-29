import {
  itemEffectSchema,
  itemUseSchema,
  weaponMasterySchema,
  type ArmorType,
  type Edition,
  type InventoryItem,
  type ItemCategory,
  type ItemEffect,
  type ItemUse,
  type WeaponMastery,
} from "../../models/character";
import { customItemSchema, type CustomItem } from "../../models/customItem";
import { createInventoryItem } from "../../models/inventory";
import { ABILITIES, DAMAGE, key, number, parseEffect, pick, slugify, text, yes, type Row } from "./packFeats";

// Objetos de un paquete de contenido. Cada objeto del JSON:
//   { "clave": "...", "nombre": "...", "tipo": "arma" | "armadura" | "escudo" | "magico" | "consumible" | "equipo",
//     "peso": 3, "valor": 15, "descripcion": "...", "sintonizacion": "sí", "edicion": "",
//     "arma": { ... }, "armadura": { ... }, "escudo": { ... },
//     "efectos": [ ... como en las dotes ... ], "cargas": 7, "recarga": "1d6+1", "usos": [ ... ] }

export const MAX_PACK_ITEMS = 1000;

const CATEGORIES: Record<string, ItemCategory> = {
  arma: "weapon",
  armadura: "armor",
  escudo: "shield",
  magico: "magic",
  objeto_magico: "magic",
  consumible: "consumable",
  pocion: "consumable",
  equipo: "gear",
  tesoro: "treasure",
  otro: "other",
};
const ARMOR_TYPES: Record<string, ArmorType> = { ligera: "light", media: "medium", pesada: "heavy" };
const MASTERY: Record<string, WeaponMastery> = {
  hender: "cleave",
  rozar: "graze",
  mella: "nick",
  empujar: "push",
  debilitar: "sap",
  ralentizar: "slow",
  derribar: "topple",
  hostigar: "vex",
};
const DICE = /^\d+d\d+([+-]\d+)?$/i;

function dice(value: unknown, field: string): string {
  const clean = text(value).replace(/\s+/g, "");
  if (!DICE.test(clean)) throw new Error(`"${field}" debe ser como "1d8" o "2d4+2"`);
  return clean;
}

const optionalNumber = (value: unknown, field: string, fallback = 0) =>
  text(value) === "" ? fallback : number(value, field);

// En los objetos, ca/iniciativa/velocidad son bonos del objeto (no hay PG por nivel).
function parseItemEffect(row: Row): ItemEffect {
  const type = key(row.tipo);
  if (type === "ca" || type === "iniciativa" || type === "velocidad") {
    return itemEffectSchema.parse({
      kind: "bonus",
      target: type === "ca" ? "ac" : type === "iniciativa" ? "initiative" : "speed",
      value: number(row.valor, "valor"),
      condition: yes(row.sin_armadura) ? "unarmored" : "always",
    });
  }
  const parsed = parseEffect(row);
  if (!parsed.sheet) throw new Error(`«${text(row.tipo)}» no sirve en un objeto`);
  return parsed.sheet;
}

function parseUse(row: Row): ItemUse {
  const saveAbility = text(row.salvacion);
  return itemUseSchema.parse({
    label: text(row.nombre) || "Usar",
    cost: optionalNumber(row.cargas, "cargas", 1),
    dice: dice(row.dados, "dados"),
    perCharge: text(row.por_carga) ? dice(row.por_carga, "por_carga") : null,
    kind: key(row.tipo) === "curacion" ? "healing" : "damage",
    damageType: text(row.tipo_dano) ? pick(DAMAGE, row.tipo_dano, "el tipo de daño") : null,
    save: saveAbility
      ? { ability: pick(ABILITIES, saveAbility, "la salvación"), dc: number(row.cd, "cd"), half: yes(row.mitad) }
      : null,
  });
}

function weaponFrom(row: Row, magicBonus: number): NonNullable<InventoryItem["weapon"]> {
  const ranged = yes(row.distancia);
  const masteryText = text(row.maestria);
  const mastery = masteryText ? (MASTERY[key(masteryText)] ?? weaponMasterySchema.parse(masteryText)) : null;
  return {
    kind: ranged ? "ranged" : "melee",
    martial: key(row.clase) !== "sencilla",
    damage: dice(row.dados, "arma.dados"),
    damageType: pick(DAMAGE, row.tipo_dano, "el tipo de daño del arma"),
    versatile: text(row.versatil) ? dice(row.versatil, "arma.versatil") : null,
    finesse: yes(row.sutil),
    thrown: yes(row.arrojadiza),
    range: text(row.alcance),
    attackBonus: magicBonus,
    damageBonus: magicBonus,
    proficient: true,
    mastery,
    masteryChosen: false,
    extraDice: text(row.dados_extra) ? dice(row.dados_extra, "arma.dados_extra") : null,
    extraDamageType: text(row.tipo_extra) ? pick(DAMAGE, row.tipo_extra, "el tipo de los dados extra") : null,
  };
}

export function rowToItem(row: Row, packSlug: string, packName: string): CustomItem {
  const name = text(row.nombre);
  if (!name) throw new Error("falta el nombre");
  const itemKey = slugify(text(row.clave) || name);
  if (!itemKey) throw new Error("la clave no tiene letras ni números");
  const editionText = text(row.edicion);
  if (editionText !== "" && editionText !== "2014" && editionText !== "2024")
    throw new Error("la edición debe ser 2014, 2024 o vacía (las dos)");
  const edition = (editionText || null) as Edition | null;
  const category = pick(CATEGORIES, row.tipo, "el tipo de objeto", "gear");
  const bonus = optionalNumber(row.bono, "bono");

  const base: InventoryItem = {
    ...createInventoryItem(name, category),
    description: text(row.descripcion),
    weight: Math.max(0, Number(text(row.peso)) || 0),
    value: Math.max(0, Number(text(row.valor)) || 0),
    properties: text(row.propiedades),
    requiresAttunement: yes(row.sintonizacion),
  };

  if (category === "weapon") {
    if (typeof row.arma !== "object" || row.arma === null) throw new Error('un arma necesita "arma": { "dados": ... }');
    const weapon = row.arma as Row;
    base.weapon = weaponFrom(weapon, optionalNumber(weapon.bono, "arma.bono", bonus));
    if (!base.properties) base.properties = text(weapon.propiedades);
  }
  if (category === "armor") {
    if (typeof row.armadura !== "object" || row.armadura === null)
      throw new Error('una armadura necesita "armadura": { "tipo": ..., "ca": ... }');
    const armor = row.armadura as Row;
    base.armor = {
      type: pick(ARMOR_TYPES, armor.tipo, "el tipo de armadura"),
      baseAc: number(armor.ca, "armadura.ca"),
      stealthDisadvantage: key(armor.sigilo) === "desventaja" || yes(armor.sigilo),
    };
    base.acBonus = optionalNumber(armor.bono, "armadura.bono", bonus);
    if (text(armor.fuerza) && !base.properties) base.properties = `Fuerza ${text(armor.fuerza)}`;
  }
  if (category === "shield") {
    const shield = (typeof row.escudo === "object" && row.escudo !== null ? row.escudo : {}) as Row;
    base.acBonus = optionalNumber(shield.ca, "escudo.ca", 2) + optionalNumber(shield.bono, "escudo.bono", bonus);
  }

  const effects = Array.isArray(row.efectos) ? (row.efectos as Row[]) : [];
  base.effects = effects.map((effect, index) => {
    try {
      return parseItemEffect(effect ?? {});
    } catch (error) {
      throw new Error(`efecto ${index + 1}: ${error instanceof Error ? error.message.split("\n")[0] : "inválido"}`, {
        cause: error,
      });
    }
  });
  const charges = optionalNumber(row.cargas, "cargas");
  if (charges > 0) base.charges = { current: charges, max: charges };
  base.rechargeDice = text(row.recarga) ? dice(row.recarga, "recarga") : null;
  const uses = Array.isArray(row.usos) ? (row.usos as Row[]) : [];
  base.uses = uses.map((use, index) => {
    try {
      return parseUse(use ?? {});
    } catch (error) {
      throw new Error(`uso ${index + 1}: ${error instanceof Error ? error.message.split("\n")[0] : "inválido"}`, {
        cause: error,
      });
    }
  });
  // Lo que da bonos funciona equipado (o sintonizado); armas y armaduras se equipan a mano.
  base.equipped = false;

  const { id: _drop, ...template } = base;
  void _drop;
  const result = customItemSchema.safeParse({
    id: `pack:${packSlug}:${edition ?? "todas"}:${itemKey}`,
    edition,
    source: packName,
    item: template,
    updatedAt: new Date().toISOString(),
  });
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? "datos inválidos");
  return result.data;
}

// Copia del objeto del paquete para el inventario de un personaje (con id propio).
export function itemFromPack(custom: CustomItem): InventoryItem {
  return { ...structuredClone(custom.item), id: crypto.randomUUID() };
}

// Ejemplos inventados para la plantilla (no son de ningún libro).
export const EXAMPLE_ITEMS: Row[] = [
  {
    clave: "hacha-de-ejemplo",
    nombre: "Hacha de ejemplo +1",
    tipo: "arma",
    peso: 4,
    arma: {
      dados: "1d8",
      tipo_dano: "cortante",
      clase: "marcial",
      versatil: "1d10",
      propiedades: "Versátil",
      maestria: "derribar",
      bono: 1,
      dados_extra: "1d6",
      tipo_extra: "frío",
    },
  },
  {
    clave: "cota-de-ejemplo",
    nombre: "Cota de ejemplo",
    tipo: "armadura",
    peso: 40,
    sintonizacion: "sí",
    armadura: { tipo: "pesada", ca: 16, sigilo: "desventaja", fuerza: 13, bono: 1 },
    efectos: [{ tipo: "resistencia", dano: "fuego" }],
  },
  {
    clave: "bastón-de-ejemplo",
    nombre: "Bastón de ejemplo",
    tipo: "magico",
    sintonizacion: "sí",
    efectos: [{ tipo: "cd_conjuros", valor: 1 }],
    cargas: 5,
    recarga: "1d4+1",
    usos: [
      {
        nombre: "Rayo de hielo",
        cargas: 1,
        dados: "4d6",
        por_carga: "1d6",
        tipo_dano: "frío",
        salvacion: "CON",
        cd: 15,
        mitad: "sí",
      },
    ],
  },
  {
    clave: "tonico-de-ejemplo",
    nombre: "Tónico de ejemplo",
    tipo: "consumible",
    peso: 0.5,
    usos: [{ nombre: "Beber", cargas: 0, dados: "3d4+3", tipo: "curación" }],
  },
];

export const ITEM_HELP = [
  'tipo: arma, armadura, escudo, magico, consumible, equipo · "sintonizacion": "sí" si la necesita · "bono": 1 para +1',
  'arma: "dados", "tipo_dano", "clase" (sencilla/marcial), "distancia": "sí", "alcance", "sutil", "versatil", "arrojadiza", "maestria", "dados_extra", "tipo_extra"',
  'armadura: "tipo" (ligera/media/pesada), "ca", "sigilo": "desventaja", "fuerza" · escudo: "ca" (2 si no se indica)',
  "efectos: los mismos de las dotes (ca, iniciativa y velocidad aquí son bonos del objeto)",
  'cargas, recarga ("1d6+1") y usos: "nombre", "cargas", "dados", "por_carga", "tipo" (daño/curación), "tipo_dano", "salvacion", "cd", "mitad"',
];
