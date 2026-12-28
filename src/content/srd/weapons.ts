import type { DamageType, Edition, WeaponMastery } from "../../models/character";

// Armas del SRD 5.1 (2014) y SRD 5.2.1 (2024). Peso en libras y precio en piezas de oro.
// Las propiedades de maestría (2024) vienen del SRD 5.2.1.

export interface WeaponDefinition {
  id: string;
  name: string;
  martial: boolean;
  kind: "melee" | "ranged";
  damage: string;
  damageType: DamageType;
  versatile: string | null;
  finesse: boolean;
  thrown: boolean;
  range: string;
  properties: string; // texto para mostrar
  weight: number;
  cost: number;
  mastery: WeaponMastery | null; // solo en 2024
}

type Base = Omit<WeaponDefinition, "versatile" | "finesse" | "thrown" | "range" | "mastery"> &
  Partial<Pick<WeaponDefinition, "versatile" | "finesse" | "thrown" | "range">>;

const w = (base: Base): WeaponDefinition => ({
  versatile: null,
  finesse: false,
  thrown: false,
  range: "",
  mastery: null,
  ...base,
});

const BASE: WeaponDefinition[] = [
  // Sencillas cuerpo a cuerpo
  w({ id: "club", name: "Clava", martial: false, kind: "melee", damage: "1d4", damageType: "bludgeoning", properties: "Ligera", weight: 2, cost: 0.1 }),
  w({ id: "dagger", name: "Daga", martial: false, kind: "melee", damage: "1d4", damageType: "piercing", finesse: true, thrown: true, range: "20/60", properties: "Sutil, ligera, arrojadiza (20/60)", weight: 1, cost: 2 }),
  w({ id: "greatclub", name: "Gran clava", martial: false, kind: "melee", damage: "1d8", damageType: "bludgeoning", properties: "A dos manos", weight: 10, cost: 0.2 }),
  w({ id: "handaxe", name: "Hacha de mano", martial: false, kind: "melee", damage: "1d6", damageType: "slashing", thrown: true, range: "20/60", properties: "Ligera, arrojadiza (20/60)", weight: 2, cost: 5 }),
  w({ id: "javelin", name: "Jabalina", martial: false, kind: "melee", damage: "1d6", damageType: "piercing", thrown: true, range: "30/120", properties: "Arrojadiza (30/120)", weight: 2, cost: 0.5 }),
  w({ id: "light-hammer", name: "Martillo ligero", martial: false, kind: "melee", damage: "1d4", damageType: "bludgeoning", thrown: true, range: "20/60", properties: "Ligera, arrojadiza (20/60)", weight: 2, cost: 2 }),
  w({ id: "mace", name: "Maza", martial: false, kind: "melee", damage: "1d6", damageType: "bludgeoning", properties: "", weight: 4, cost: 5 }),
  w({ id: "quarterstaff", name: "Bastón", martial: false, kind: "melee", damage: "1d6", damageType: "bludgeoning", versatile: "1d8", properties: "Versátil (1d8)", weight: 4, cost: 0.2 }),
  w({ id: "sickle", name: "Hoz", martial: false, kind: "melee", damage: "1d4", damageType: "slashing", properties: "Ligera", weight: 2, cost: 1 }),
  w({ id: "spear", name: "Lanza", martial: false, kind: "melee", damage: "1d6", damageType: "piercing", versatile: "1d8", thrown: true, range: "20/60", properties: "Arrojadiza (20/60), versátil (1d8)", weight: 3, cost: 1 }),
  // Sencillas a distancia
  w({ id: "light-crossbow", name: "Ballesta ligera", martial: false, kind: "ranged", damage: "1d8", damageType: "piercing", range: "80/320", properties: "Munición (80/320), carga, a dos manos", weight: 5, cost: 25 }),
  w({ id: "dart", name: "Dardo", martial: false, kind: "ranged", damage: "1d4", damageType: "piercing", finesse: true, thrown: true, range: "20/60", properties: "Sutil, arrojadiza (20/60)", weight: 0.25, cost: 0.05 }),
  w({ id: "shortbow", name: "Arco corto", martial: false, kind: "ranged", damage: "1d6", damageType: "piercing", range: "80/320", properties: "Munición (80/320), a dos manos", weight: 2, cost: 25 }),
  w({ id: "sling", name: "Honda", martial: false, kind: "ranged", damage: "1d4", damageType: "bludgeoning", range: "30/120", properties: "Munición (30/120)", weight: 0, cost: 0.1 }),
  // Marciales cuerpo a cuerpo
  w({ id: "battleaxe", name: "Hacha de batalla", martial: true, kind: "melee", damage: "1d8", damageType: "slashing", versatile: "1d10", properties: "Versátil (1d10)", weight: 4, cost: 10 }),
  w({ id: "flail", name: "Mangual", martial: true, kind: "melee", damage: "1d8", damageType: "bludgeoning", properties: "", weight: 2, cost: 10 }),
  w({ id: "glaive", name: "Guja", martial: true, kind: "melee", damage: "1d10", damageType: "slashing", properties: "Pesada, alcance, a dos manos", weight: 6, cost: 20 }),
  w({ id: "greataxe", name: "Gran hacha", martial: true, kind: "melee", damage: "1d12", damageType: "slashing", properties: "Pesada, a dos manos", weight: 7, cost: 30 }),
  w({ id: "greatsword", name: "Espadón", martial: true, kind: "melee", damage: "2d6", damageType: "slashing", properties: "Pesada, a dos manos", weight: 6, cost: 50 }),
  w({ id: "halberd", name: "Alabarda", martial: true, kind: "melee", damage: "1d10", damageType: "slashing", properties: "Pesada, alcance, a dos manos", weight: 6, cost: 20 }),
  w({ id: "longsword", name: "Espada larga", martial: true, kind: "melee", damage: "1d8", damageType: "slashing", versatile: "1d10", properties: "Versátil (1d10)", weight: 3, cost: 15 }),
  w({ id: "maul", name: "Mazo", martial: true, kind: "melee", damage: "2d6", damageType: "bludgeoning", properties: "Pesada, a dos manos", weight: 10, cost: 10 }),
  w({ id: "morningstar", name: "Lucero del alba", martial: true, kind: "melee", damage: "1d8", damageType: "piercing", properties: "", weight: 4, cost: 15 }),
  w({ id: "pike", name: "Pica", martial: true, kind: "melee", damage: "1d10", damageType: "piercing", properties: "Pesada, alcance, a dos manos", weight: 18, cost: 5 }),
  w({ id: "rapier", name: "Estoque", martial: true, kind: "melee", damage: "1d8", damageType: "piercing", finesse: true, properties: "Sutil", weight: 2, cost: 25 }),
  w({ id: "scimitar", name: "Cimitarra", martial: true, kind: "melee", damage: "1d6", damageType: "slashing", finesse: true, properties: "Sutil, ligera", weight: 3, cost: 25 }),
  w({ id: "shortsword", name: "Espada corta", martial: true, kind: "melee", damage: "1d6", damageType: "piercing", finesse: true, properties: "Sutil, ligera", weight: 2, cost: 10 }),
  w({ id: "trident", name: "Tridente", martial: true, kind: "melee", damage: "1d6", damageType: "piercing", versatile: "1d8", thrown: true, range: "20/60", properties: "Arrojadiza (20/60), versátil (1d8)", weight: 4, cost: 5 }),
  w({ id: "war-pick", name: "Pico de guerra", martial: true, kind: "melee", damage: "1d8", damageType: "piercing", properties: "", weight: 2, cost: 5 }),
  w({ id: "warhammer", name: "Martillo de guerra", martial: true, kind: "melee", damage: "1d8", damageType: "bludgeoning", versatile: "1d10", properties: "Versátil (1d10)", weight: 2, cost: 15 }),
  w({ id: "whip", name: "Látigo", martial: true, kind: "melee", damage: "1d4", damageType: "slashing", finesse: true, properties: "Sutil, alcance", weight: 3, cost: 2 }),
  // Marciales a distancia
  w({ id: "hand-crossbow", name: "Ballesta de mano", martial: true, kind: "ranged", damage: "1d6", damageType: "piercing", range: "30/120", properties: "Munición (30/120), ligera, carga", weight: 3, cost: 75 }),
  w({ id: "heavy-crossbow", name: "Ballesta pesada", martial: true, kind: "ranged", damage: "1d10", damageType: "piercing", range: "100/400", properties: "Munición (100/400), pesada, carga, a dos manos", weight: 18, cost: 50 }),
  w({ id: "longbow", name: "Arco largo", martial: true, kind: "ranged", damage: "1d8", damageType: "piercing", range: "150/600", properties: "Munición (150/600), pesada, a dos manos", weight: 2, cost: 50 }),
];

// Cambios de las reglas 2024 sobre la tabla de 2014.
const CHANGES_2024: Record<string, Partial<WeaponDefinition>> = {
  trident: { damage: "1d8", versatile: "1d10", properties: "Arrojadiza (20/60), versátil (1d10)" },
  "war-pick": { versatile: "1d10", properties: "Versátil (1d10)" },
};

// Maestría de cada arma en el SRD 5.2.1.
const MASTERY_2024: Record<string, WeaponMastery> = {
  club: "slow",
  dagger: "nick",
  greatclub: "push",
  handaxe: "vex",
  javelin: "slow",
  "light-hammer": "nick",
  mace: "sap",
  quarterstaff: "topple",
  sickle: "nick",
  spear: "sap",
  "light-crossbow": "slow",
  dart: "vex",
  shortbow: "vex",
  sling: "slow",
  battleaxe: "topple",
  flail: "sap",
  glaive: "graze",
  greataxe: "cleave",
  greatsword: "graze",
  halberd: "cleave",
  longsword: "sap",
  maul: "topple",
  morningstar: "sap",
  pike: "push",
  rapier: "vex",
  scimitar: "nick",
  shortsword: "vex",
  trident: "topple",
  "war-pick": "sap",
  warhammer: "push",
  whip: "slow",
  "hand-crossbow": "vex",
  "heavy-crossbow": "push",
  longbow: "slow",
};

export function weaponsFor(edition: Edition): WeaponDefinition[] {
  return BASE.map((weapon) => {
    const changes = edition === "2024" ? CHANGES_2024[weapon.id] : undefined;
    const mastery = edition === "2024" ? (MASTERY_2024[weapon.id] ?? null) : null;
    return { ...weapon, ...changes, mastery, id: `${edition === "2014" ? "srd51" : "srd521"}:${weapon.id}` };
  });
}

export function findWeapon(edition: Edition, id: string | null | undefined): WeaponDefinition | undefined {
  return id ? weaponsFor(edition).find((weapon) => weapon.id === id) : undefined;
}

// Busca un arma del catálogo por su nombre (para armas guardadas antes de tener maestría).
export function findWeaponByName(edition: Edition, name: string): WeaponDefinition | undefined {
  const clean = name.trim().toLowerCase();
  return weaponsFor(edition).find((weapon) => weapon.name.toLowerCase() === clean);
}
