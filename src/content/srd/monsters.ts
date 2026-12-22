import type { Ability } from "../../models/character";
import { parseSaveBonuses } from "../../models/saves";
import data from "./data/monstruos-srd.json";

// Bestiario del SRD (CC-BY-4.0). 2014: texto oficial en español del SRD 5.1.
// 2024: nuestra traducción del SRD 5.2.1 (por lotes). Se genera con scripts/srd/build_monsters.py.
// Este módulo pesa ~0,5 MB: solo lo importa la página del bestiario, que se carga aparte.

export interface MonsterEntry {
  name: string;
  text: string; // párrafos separados por línea en blanco
}

export interface Monster {
  id: string; // srd51:<index> o srd521:<index>
  edition: "2014" | "2024";
  name: string;
  size: string;
  type: string;
  swarm: boolean;
  tags: string | null;
  alignment: string;
  ac: number;
  acNote: string | null;
  hp: number;
  hpFormula: string | null;
  speed: string;
  abilities: number[]; // FUE, DES, CON, INT, SAB, CAR
  cr: string;
  crValue: number;
  xp: number;
  saves?: string;
  skills?: string;
  vulnerabilities?: string;
  resistances?: string;
  immunities?: string;
  conditionImmunities?: string;
  senses?: string;
  languages?: string;
  initiative?: number; // 2024 lo trae escrito; en 2014 es el modificador de DES
  traits?: MonsterEntry[];
  actions?: MonsterEntry[];
  bonusActions?: MonsterEntry[];
  reactions?: MonsterEntry[];
  legendary?: MonsterEntry[];
  legendaryIntro?: string;
}

export const SRD_MONSTERS = data as Monster[];

export const MONSTER_TYPES = [...new Set(SRD_MONSTERS.map((monster) => monster.type))].sort((a, b) =>
  a.localeCompare(b, "es"),
);

export const CHALLENGE_RATINGS = [...new Set(SRD_MONSTERS.map((monster) => monster.cr))].sort(
  (a, b) => crToNumber(a) - crToNumber(b),
);

export function crToNumber(cr: string): number {
  if (cr.includes("/")) {
    const [num, den] = cr.split("/").map(Number);
    return num / den;
  }
  return Number(cr);
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatModifier(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

const ABILITY_ORDER: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

// Bonificador de salvación: el escrito en su ficha o, si no tiene, el modificador de la característica.
export function monsterSaveBonus(monster: Monster, ability: Ability): number {
  return parseSaveBonuses(monster.saves)[ability] ?? abilityModifier(monster.abilities[ABILITY_ORDER.indexOf(ability)]);
}

export function monsterInitiative(monster: Monster): number {
  return monster.initiative ?? abilityModifier(monster.abilities[1]);
}

export interface MonsterFilters {
  text: string;
  edition: "all" | "2014" | "2024";
  type: string; // "" = todos
  crMin: string; // "" = sin límite
  crMax: string;
  size?: string; // "" = todos
  movement?: "" | "volar" | "nadar" | "trepar" | "excavar";
}

export const emptyMonsterFilters: MonsterFilters = {
  text: "",
  edition: "all",
  type: "",
  crMin: "",
  crMax: "",
  size: "",
  movement: "",
};

export const MONSTER_SIZES = ["Diminuto", "Pequeño", "Mediano", "Grande", "Enorme", "Gargantuesco"];

export const MOVEMENTS: { id: NonNullable<MonsterFilters["movement"]>; label: string }[] = [
  { id: "volar", label: "Vuela" },
  { id: "nadar", label: "Nada" },
  { id: "trepar", label: "Trepa" },
  { id: "excavar", label: "Excava" },
];

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function filterMonsters(monsters: Monster[], filters: MonsterFilters): Monster[] {
  const query = normalize(filters.text.trim());
  const min = filters.crMin === "" ? -1 : crToNumber(filters.crMin);
  const max = filters.crMax === "" ? Infinity : crToNumber(filters.crMax);
  return monsters
    .filter(
      (monster) =>
        (filters.edition === "all" || monster.edition === filters.edition) &&
        (filters.type === "" || monster.type === filters.type) &&
        monster.crValue >= min &&
        monster.crValue <= max &&
        (!filters.size || monster.size === filters.size) &&
        (!filters.movement || new RegExp(`\\b${filters.movement}\\b`, "i").test(monster.speed)) &&
        (query === "" || normalize(monster.name).includes(query)),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "es") || a.edition.localeCompare(b.edition));
}

// Tiradas que se pueden hacer con un toque desde el texto de una acción.
export interface MonsterRoll {
  kind: "attack" | "damage";
  formula: string; // "1d20+4" o "1d6+2"
  label: string; // "+4" o "1d6+2 cortante"
}

const ATTACK_BONUS = /([+−-]\s*\d+)\s+a impactar/;
// "5 (1d6 + 2) de daño cortante" y en 2024 "5 (1d6 + 2) de daño Cortante"
const DAMAGE = /\d+\s*\((\d+d\d+(?:\s*[+−-]\s*\d+)?)\)\s+de daño(?: de)?\s+([a-záéíóúñ]+)/gi;

export function actionRolls(text: string): MonsterRoll[] {
  const rolls: MonsterRoll[] = [];
  const attack = ATTACK_BONUS.exec(text);
  if (attack) {
    const bonus = attack[1].replace(/\s/g, "").replace("−", "-");
    rolls.push({ kind: "attack", formula: `1d20${bonus}`, label: bonus });
  }
  for (const match of text.matchAll(DAMAGE)) {
    const formula = match[1].replace(/\s/g, "").replace("−", "-");
    rolls.push({ kind: "damage", formula, label: `${formula} ${match[2].toLowerCase()}` });
  }
  return rolls;
}
