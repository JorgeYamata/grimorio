import {
  featEffectSchema,
  itemEffectSchema,
  type Ability,
  type DamageType,
  type Edition,
  type FeatCategory,
  type FeatEffect,
  type ItemEffect,
  type SkillId,
} from "../../models/character";
import { customFeatSchema, type CustomFeat } from "../../models/customFeat";
import { normalizeText } from "../spellFilters";

// Dotes de un paquete de contenido. Cada dote del JSON:
//   { "clave": "...", "nombre": "...", "tipo": "general", "edicion": "", "requisito": "...",
//     "descripcion": "...", "efectos": [ { "tipo": "ataque_poderoso", "ataque": -5, "dano": 10, "armas": "pesadas" } ] }
// Los efectos se escriben en español (ver EFFECT_HELP); también se aceptan tal como los guarda la app.

export type Row = Record<string, unknown>;

export const MAX_PACK_FEATS = 500;

export const text = (value: unknown) => (value === undefined || value === null ? "" : String(value).trim());
export const key = (value: unknown) => normalizeText(text(value)).replace(/\s+/g, "_");
export const yes = (value: unknown) =>
  value === true || ["si", "sí", "true", "1", "x"].includes(normalizeText(text(value)));

export function slugify(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function number(value: unknown, field: string): number {
  const parsed = Number(text(value));
  if (text(value) === "" || !Number.isInteger(parsed)) throw new Error(`"${field}" debe ser un número entero`);
  return parsed;
}

const CATEGORIES: Record<string, FeatCategory> = {
  origen: "origin",
  general: "general",
  estilo: "fightingStyle",
  estilo_de_combate: "fightingStyle",
  epica: "epic",
  don_epico: "epic",
  otra: "other",
  otro: "other",
};
export const ABILITIES: Record<string, Ability> = {
  fue: "str",
  fuerza: "str",
  des: "dex",
  destreza: "dex",
  con: "con",
  constitucion: "con",
  int: "int",
  inteligencia: "int",
  sab: "wis",
  sabiduria: "wis",
  car: "cha",
  carisma: "cha",
};
export const SKILLS: Record<string, SkillId> = {
  acrobacias: "acrobatics",
  trato_con_animales: "animalHandling",
  conocimiento_arcano: "arcana",
  arcano: "arcana",
  atletismo: "athletics",
  engano: "deception",
  historia: "history",
  perspicacia: "insight",
  intimidacion: "intimidation",
  investigacion: "investigation",
  medicina: "medicine",
  naturaleza: "nature",
  percepcion: "perception",
  interpretacion: "performance",
  persuasion: "persuasion",
  religion: "religion",
  juego_de_manos: "sleightOfHand",
  sigilo: "stealth",
  supervivencia: "survival",
};
export const DAMAGE: Record<string, DamageType> = {
  contundente: "bludgeoning",
  perforante: "piercing",
  cortante: "slashing",
  acido: "acid",
  frio: "cold",
  fuego: "fire",
  fuerza: "force",
  relampago: "lightning",
  rayo: "lightning",
  necrotico: "necrotic",
  veneno: "poison",
  psiquico: "psychic",
  radiante: "radiant",
  trueno: "thunder",
};
export const WEAPONS: Record<string, "all" | "melee" | "ranged" | "heavy"> = {
  todas: "all",
  cuerpo_a_cuerpo: "melee",
  distancia: "ranged",
  a_distancia: "ranged",
  pesadas: "heavy",
};
const ON: Record<string, "check" | "save" | "attack" | "initiative"> = {
  pruebas: "check",
  salvaciones: "save",
  ataques: "attack",
  iniciativa: "initiative",
};
const BASIC: Record<string, FeatEffect["target"]> = {
  ca: "ac",
  iniciativa: "initiative",
  velocidad: "speed",
  pg: "hp",
  pg_por_nivel: "hpPerLevel",
};
const BONUS: Record<string, Extract<ItemEffect, { kind: "bonus" }>["target"]> = {
  salvaciones: "save",
  pruebas: "check",
  ataque: "attack",
  dano: "damage",
  ataque_conjuro: "spellAttack",
  cd_conjuros: "spellDc",
};

export function pick<T>(map: Record<string, T>, value: unknown, field: string, fallback?: T): T {
  const found = map[key(value)];
  if (found !== undefined) return found;
  if (text(value) === "" && fallback !== undefined) return fallback;
  throw new Error(`no entiendo ${field} «${text(value)}»`);
}

// Un efecto del JSON → efecto básico (CA, iniciativa, velocidad, PG) o avanzado.
export function parseEffect(row: Row): { basic?: FeatEffect; sheet?: ItemEffect } {
  // Tal como lo guarda la app (por ejemplo, copiado de un respaldo).
  if (typeof row.kind === "string") return { sheet: itemEffectSchema.parse(row) };
  if (typeof row.target === "string") return { basic: featEffectSchema.parse(row) };

  const type = key(row.tipo);
  const weapons = () => pick(WEAPONS, row.armas, "las armas", "all");
  if (BASIC[type]) {
    return {
      basic: {
        target: BASIC[type],
        value: text(row.valor) === "" ? 0 : number(row.valor, "valor"),
        addProficiency: yes(row.competencia),
        condition: yes(row.solo_con_armadura) ? "armored" : "always",
      },
    };
  }
  if (BONUS[type]) {
    return { sheet: { kind: "bonus", target: BONUS[type], value: number(row.valor, "valor"), condition: "always" } };
  }
  switch (type) {
    case "ventaja":
    case "desventaja":
      return {
        sheet: {
          kind: "advantage",
          mode: type === "ventaja" ? "advantage" : "disadvantage",
          on: pick(ON, row.en, "en qué tiradas", "check"),
          ability: text(row.caracteristica) ? pick(ABILITIES, row.caracteristica, "la característica") : null,
          skill: text(row.habilidad) ? pick(SKILLS, row.habilidad, "la habilidad") : null,
        },
      };
    case "resistencia":
      return { sheet: { kind: "resistance", damageType: pick(DAMAGE, row.dano, "el tipo de daño") } };
    case "fija":
    case "fija_caracteristica":
      return {
        sheet: {
          kind: "setScore",
          ability: pick(ABILITIES, row.caracteristica, "la característica"),
          score: number(row.valor, "valor"),
        },
      };
    case "dano_armas":
      return {
        sheet: {
          kind: "weaponDamage",
          value: text(row.valor) === "" ? 0 : number(row.valor, "valor"),
          addProficiency: yes(row.competencia),
          weapons: weapons(),
        },
      };
    case "ataque_poderoso":
      return {
        sheet: {
          kind: "powerAttack",
          attack: number(row.ataque, "ataque"),
          damage: number(row.dano, "dano"),
          weapons: weapons(),
        },
      };
    case "dado_extra":
      return {
        sheet: itemEffectSchema.parse({
          kind: "weaponExtra",
          label: text(row.nombre),
          dice: text(row.dados),
          weapons: weapons(),
          note: text(row.nota),
        }),
      };
    default:
      throw new Error(`no entiendo el tipo de efecto «${text(row.tipo)}»`);
  }
}

export function rowToFeat(row: Row, packSlug: string, packName: string, defaultEdition: Edition): CustomFeat {
  const name = text(row.nombre);
  if (!name) throw new Error("falta el nombre");
  const featKey = slugify(text(row.clave) || name);
  if (!featKey) throw new Error("la clave no tiene letras ni números");
  const editionText = text(row.edicion);
  const edition: Edition = editionText === "" ? defaultEdition : (editionText as Edition);
  if (edition !== "2014" && edition !== "2024") throw new Error("la edición debe ser 2014 o 2024");
  const rawEffects = row.efectos === undefined || row.efectos === null ? [] : row.efectos;
  if (!Array.isArray(rawEffects)) throw new Error('"efectos" debe ser una lista');
  const effects: FeatEffect[] = [];
  const sheetEffects: ItemEffect[] = [];
  (rawEffects as Row[]).forEach((effect, index) => {
    try {
      const parsed = parseEffect(effect ?? {});
      if (parsed.basic) effects.push(parsed.basic);
      if (parsed.sheet) sheetEffects.push(parsed.sheet);
    } catch (error) {
      const message = error instanceof Error ? error.message : "datos inválidos";
      throw new Error(`efecto ${index + 1}: ${message.split("\n")[0]}`, { cause: error });
    }
  });
  const result = customFeatSchema.safeParse({
    id: `pack:${packSlug}:${edition}:${featKey}`,
    edition,
    name,
    category: pick(CATEGORIES, row.tipo, "el tipo de dote", "general"),
    source: packName,
    prerequisite: text(row.requisito),
    description: text(row.descripcion),
    effects,
    sheetEffects,
    updatedAt: new Date().toISOString(),
  });
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? "datos inválidos");
  return result.data;
}

// Ejemplo inventado para la plantilla (no es texto de ningún libro).
export const EXAMPLE_FEATS: Row[] = [
  {
    clave: "golpe-de-ejemplo",
    nombre: "Golpe de ejemplo",
    tipo: "general",
    edicion: "",
    requisito: "Nivel 4+",
    descripcion: "Dote inventada para mostrar el formato. Reemplázala por las tuyas.",
    efectos: [
      { tipo: "ataque_poderoso", ataque: -5, dano: 10, armas: "pesadas" },
      {
        tipo: "dado_extra",
        nombre: "Golpe con el mango",
        dados: "1d4",
        armas: "cuerpo a cuerpo",
        nota: "acción adicional",
      },
      { tipo: "pg_por_nivel", valor: 1 },
      { tipo: "ventaja", en: "pruebas", habilidad: "atletismo" },
    ],
  },
];

// Ayuda para la página de Ajustes: qué efectos se pueden escribir.
export const EFFECT_HELP = [
  'ca, iniciativa, velocidad, pg, pg_por_nivel: "valor" (y "competencia": "sí" para sumar tu competencia)',
  'salvaciones, pruebas, ataque, dano, ataque_conjuro, cd_conjuros: "valor"',
  'ventaja / desventaja: "en" (pruebas, salvaciones, ataques, iniciativa) y opcional "caracteristica" o "habilidad"',
  'resistencia: "dano" (fuego, veneno…) · fija: "caracteristica" y "valor"',
  'dano_armas: "valor", "competencia", "armas" (todas, cuerpo a cuerpo, distancia, pesadas)',
  'ataque_poderoso: "ataque", "dano", "armas" · dado_extra: "nombre", "dados", "armas", "nota"',
];
