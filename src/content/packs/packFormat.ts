import type { Ability, DamageType, Edition } from "../../models/character";
import {
  spellEffectSchema,
  spellSchema,
  type CantripScaling,
  type Spell,
  type SpellClass,
  type SpellResolution,
  type SpellSchool,
} from "../../models/spell";
import { customSubclassSchema, type CustomSubclass } from "../../models/subclass";
import type { CustomFeat } from "../../models/customFeat";
import { EXAMPLE_FEATS, MAX_PACK_FEATS, rowToFeat } from "./packFeats";
import { EXAMPLE_ITEMS, MAX_PACK_ITEMS, rowToItem } from "./packItems";
import {
  detectSheetKind,
  featRowsFromSheet,
  itemRowsFromSheet,
  SHEET_LABELS,
  subclassRowsFromSheet,
  type SheetKind,
} from "./packSheets";
import type { CustomItem } from "../../models/customItem";
import { normalizeText } from "../spellFilters";

// Paquetes de contenido: archivos privados (JSON u hoja de cálculo CSV) con hechizos de tus libros.
// Se importan en Ajustes y quedan solo en tu cuenta; la app pública solo trae el SRD.
//
// JSON:  { "formato": "grimorio-paquete", "version": 1, "nombre": "Mis libros", "edicion": "2014",
//          "hechizos": [ { "clave": "...", "nombre": "...", "nivel": 0, ... } ] }
//          "subclases": [ { "clave": "...", "nombre": "...", "clase": "Paladín", "descripcion": "...",
//                           "rasgos": [ { "nivel": 3, "nombre": "...", "descripcion": "..." } ] } ] }
//          "dotes": [ { "clave": "...", "nombre": "...", "tipo": "general", "efectos": [ ... ] } ] (ver packFeats.ts)
//          "objetos": [ { "clave": "...", "nombre": "...", "tipo": "arma", "arma": { ... } } ] (ver packItems.ts)
//        (un paquete puede traer hechizos, subclases, dotes o cualquier combinación)
// CSV:   una fila por hechizo con las mismas columnas (ver PACK_COLUMNS); el nombre del paquete se escribe al importar.

export const PACK_FORMAT = "grimorio-paquete";
export const MAX_PACK_SPELLS = 2000;
export const MAX_PACK_SUBCLASSES = 300;

// Columnas (y claves del JSON) en el orden de la plantilla.
export const PACK_COLUMNS = [
  "clave",
  "nombre",
  "nivel",
  "escuela",
  "tiempo",
  "alcance",
  "componentes",
  "material",
  "duracion",
  "concentracion",
  "ritual",
  "clases",
  "descripcion",
  "niveles_superiores",
  "edicion",
  "tirada",
  "salvacion",
  "dados",
  "tipo_dano",
  "mitad",
  "suma_mod",
  "extra",
  "rayos",
  "dados_por_nivel",
  "cada_niveles",
  "rayos_por_nivel",
  "truco_mejora",
] as const;

type Row = Record<string, unknown>;

// ---------- Palabras en español que entiende el lector (sin acentos ni mayúsculas) ----------

const SCHOOLS: Record<string, SpellSchool> = {
  abjuracion: "abjuration",
  conjuracion: "conjuration",
  adivinacion: "divination",
  encantamiento: "enchantment",
  evocacion: "evocation",
  ilusion: "illusion",
  nigromancia: "necromancy",
  transmutacion: "transmutation",
};
const CLASSES: Record<string, SpellClass> = {
  bardo: "bard",
  clerigo: "cleric",
  druida: "druid",
  paladin: "paladin",
  explorador: "ranger",
  hechicero: "sorcerer",
  brujo: "warlock",
  mago: "wizard",
};
const ABILITIES: Record<string, Ability> = {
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
// Las 12 clases (para las subclases). Acepta también el nombre en inglés.
const ALL_CLASSES: Record<string, string> = {
  barbaro: "barbarian",
  bardo: "bard",
  clerigo: "cleric",
  druida: "druid",
  guerrero: "fighter",
  monje: "monk",
  paladin: "paladin",
  explorador: "ranger",
  picaro: "rogue",
  hechicero: "sorcerer",
  brujo: "warlock",
  mago: "wizard",
};
const DAMAGE: Record<string, DamageType> = {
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
const RESOLUTIONS: Record<string, SpellResolution> = {
  ataque: "attack",
  salvacion: "save",
  automatico: "auto",
  auto: "auto",
  curacion: "heal",
};
const CANTRIP: Record<string, CantripScaling> = { no: "none", dados: "dice", rayos: "instances" };

// Acepta la palabra en español o el valor interno en inglés.
function lookup<T extends string>(map: Record<string, T>, value: unknown): T | undefined {
  const key = normalizeText(String(value ?? ""));
  if (key === "") return undefined;
  return map[key] ?? (Object.values(map).includes(key as T) ? (key as T) : undefined);
}

const text = (value: unknown) => (value === undefined || value === null ? "" : String(value).trim());

function yesNo(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  return ["si", "sí", "s", "x", "1", "true", "verdadero"].includes(normalizeText(text(value)));
}

function integer(value: unknown, fallback: number): number {
  const raw = text(value);
  if (raw === "") return fallback;
  const number = Number(raw);
  return Number.isInteger(number) ? number : Number.NaN;
}

// "mi-hechizo" a partir de un nombre (para claves e identificadores).
export function slugify(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// ---------- Una fila (o un objeto del JSON) → hechizo ----------

function rowToSpell(row: Row, packSlug: string, packName: string, defaultEdition: Edition): Spell {
  const name = text(row.nombre);
  if (!name) throw new Error("falta el nombre");
  const key = slugify(text(row.clave) || name);
  if (!key) throw new Error("la clave no tiene letras ni números");

  const level = integer(row.nivel, Number.NaN);
  if (!Number.isInteger(level) || level < 0 || level > 9)
    throw new Error("el nivel debe ser un número de 0 (truco) a 9");

  const school = lookup(SCHOOLS, row.escuela);
  if (!school) throw new Error(`no entiendo la escuela «${text(row.escuela)}»`);

  const editionText = text(row.edicion);
  const edition: Edition = editionText === "" ? defaultEdition : (editionText as Edition);
  if (edition !== "2014" && edition !== "2024") throw new Error("la edición debe ser 2014 o 2024");

  const componentsText = normalizeText(text(row.componentes));
  const materialText = text(row.material);
  const components = {
    verbal: /\bv\b/.test(componentsText),
    somatic: /\bs\b/.test(componentsText),
    material: /\bm\b/.test(componentsText) || materialText !== "",
    materialDescription: materialText,
  };

  const classes: SpellClass[] = [];
  for (const part of text(row.clases).split(/[,;/]/)) {
    if (part.trim() === "") continue;
    const spellClass = lookup(CLASSES, part);
    if (!spellClass) throw new Error(`no entiendo la clase «${part.trim()}»`);
    if (!classes.includes(spellClass)) classes.push(spellClass);
  }

  let effect = null;
  if (text(row.tirada) !== "" && normalizeText(text(row.tirada)) !== "no") {
    const resolution = lookup(RESOLUTIONS, row.tirada);
    if (!resolution)
      throw new Error(`no entiendo la tirada «${text(row.tirada)}» (ataque, salvación, automático o curación)`);
    const save = resolution === "save" ? lookup(ABILITIES, row.salvacion) : undefined;
    if (resolution === "save" && !save)
      throw new Error("falta la característica de la salvación (FUE, DES, CON, INT, SAB o CAR)");
    const damageType = resolution === "heal" ? null : (lookup(DAMAGE, row.tipo_dano) ?? null);
    if (resolution !== "heal" && text(row.dados) !== "" && !damageType) {
      throw new Error(`no entiendo el tipo de daño «${text(row.tipo_dano)}»`);
    }
    const parsed = spellEffectSchema.safeParse({
      resolution,
      save: save ?? null,
      halfOnSave: yesNo(row.mitad),
      dice: text(row.dados),
      addModifier: yesNo(row.suma_mod),
      bonus: integer(row.extra, 0),
      damageType,
      instances: integer(row.rayos, 1),
      upcastDice: text(row.dados_por_nivel),
      upcastEvery: integer(row.cada_niveles, 1),
      upcastInstances: integer(row.rayos_por_nivel, 0),
      cantripScaling: lookup(CANTRIP, row.truco_mejora) ?? "none",
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "la tirada tiene datos inválidos");
    effect = parsed.data;
  }

  const result = spellSchema.safeParse({
    id: `pack:${packSlug}:${edition}:${key}`,
    edition,
    source: packName,
    name,
    level,
    school,
    castingTime: text(row.tiempo),
    range: text(row.alcance),
    components,
    duration: text(row.duracion),
    concentration: yesNo(row.concentracion),
    ritual: yesNo(row.ritual),
    classes,
    description: text(row.descripcion),
    higherLevels: text(row.niveles_superiores),
    effect,
    updatedAt: new Date().toISOString(),
  });
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? "datos inválidos");
  return result.data;
}

// ---------- Un objeto de "subclases" → subclase ----------

function rowToSubclass(row: Row, packSlug: string, packName: string, defaultEdition: Edition): CustomSubclass {
  const name = text(row.nombre);
  if (!name) throw new Error("falta el nombre");
  const key = slugify(text(row.clave) || name);
  if (!key) throw new Error("la clave no tiene letras ni números");
  const classId = lookup(ALL_CLASSES, row.clase);
  if (!classId) throw new Error(`no entiendo la clase «${text(row.clase)}»`);
  const editionText = text(row.edicion);
  const edition: Edition = editionText === "" ? defaultEdition : (editionText as Edition);
  if (edition !== "2014" && edition !== "2024") throw new Error("la edición debe ser 2014 o 2024");
  const rawFeatures = row.rasgos === undefined || row.rasgos === null ? [] : row.rasgos;
  if (!Array.isArray(rawFeatures)) throw new Error('"rasgos" debe ser una lista');
  const features = (rawFeatures as Row[]).map((feature, index) => {
    const level = integer(feature?.nivel, Number.NaN);
    if (!Number.isInteger(level) || level < 1 || level > 20)
      throw new Error(`el rasgo ${index + 1} necesita un nivel de 1 a 20`);
    const featureName = text(feature?.nombre);
    if (!featureName) throw new Error(`el rasgo ${index + 1} no tiene nombre`);
    return { level, name: featureName, description: text(feature?.descripcion) };
  });
  features.sort((a, b) => a.level - b.level);
  const aliases = Array.isArray(row.otros_nombres) ? (row.otros_nombres as unknown[]).map(text).filter(Boolean) : [];
  const result = customSubclassSchema.safeParse({
    id: `pack:${packSlug}:${edition}:${key}`,
    edition,
    classId,
    name,
    source: packName,
    aliases,
    intro: text(row.descripcion),
    features,
    updatedAt: new Date().toISOString(),
  });
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? "datos inválidos");
  return result.data;
}

export interface ParsedPack {
  name: string;
  slug: string;
  spells: Spell[];
  subclasses: CustomSubclass[];
  feats: CustomFeat[];
  items: CustomItem[];
  errors: string[];
  // Qué tipos trae el archivo: al importar solo se reemplazan esos (una hoja de dotes no borra los hechizos).
  // Sin indicar (JSON): todos.
  kinds?: SheetKind[]; // "Fila 4 (Rayo de luna): falta el nombre"
}

function buildPack(
  rows: Row[],
  name: string,
  edition: Edition,
  where: (index: number) => string,
  subclassRows: Row[] = [],
  featRows: Row[] = [],
  itemRows: Row[] = [],
): ParsedPack {
  const packName = name.trim();
  const slug = slugify(packName);
  if (!slug) throw new Error("El paquete necesita un nombre.");
  if (rows.length > MAX_PACK_SPELLS) throw new Error(`Un paquete puede tener como máximo ${MAX_PACK_SPELLS} hechizos.`);
  if (subclassRows.length > MAX_PACK_SUBCLASSES)
    throw new Error(`Un paquete puede tener como máximo ${MAX_PACK_SUBCLASSES} subclases.`);
  if (featRows.length > MAX_PACK_FEATS) throw new Error(`Un paquete puede tener como máximo ${MAX_PACK_FEATS} dotes.`);
  if (itemRows.length > MAX_PACK_ITEMS)
    throw new Error(`Un paquete puede tener como máximo ${MAX_PACK_ITEMS} objetos.`);

  const spells: Spell[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  rows.forEach((row, index) => {
    const label = text(row.nombre) ? ` (${text(row.nombre)})` : "";
    try {
      const spell = rowToSpell(row, slug, packName, edition);
      if (seen.has(spell.id)) throw new Error("está repetido (misma clave y edición)");
      seen.add(spell.id);
      spells.push(spell);
    } catch (error) {
      errors.push(`${where(index)}${label}: ${error instanceof Error ? error.message : "datos inválidos"}`);
    }
  });
  const subclasses: CustomSubclass[] = [];
  const seenSubclasses = new Set<string>();
  subclassRows.forEach((row, index) => {
    const label = text(row?.nombre) ? ` (${text(row.nombre)})` : "";
    try {
      const subclass = rowToSubclass(row ?? {}, slug, packName, edition);
      if (seenSubclasses.has(subclass.id)) throw new Error("está repetida (misma clave y edición)");
      seenSubclasses.add(subclass.id);
      subclasses.push(subclass);
    } catch (error) {
      errors.push(`Subclase ${index + 1}${label}: ${error instanceof Error ? error.message : "datos inválidos"}`);
    }
  });
  const feats: CustomFeat[] = [];
  const seenFeats = new Set<string>();
  featRows.forEach((row, index) => {
    const label = text(row?.nombre) ? ` (${text(row.nombre)})` : "";
    try {
      const feat = rowToFeat(row ?? {}, slug, packName, edition);
      if (seenFeats.has(feat.id)) throw new Error("está repetida (misma clave y edición)");
      seenFeats.add(feat.id);
      feats.push(feat);
    } catch (error) {
      errors.push(`Dote ${index + 1}${label}: ${error instanceof Error ? error.message : "datos inválidos"}`);
    }
  });
  const items: CustomItem[] = [];
  const seenItems = new Set<string>();
  itemRows.forEach((row, index) => {
    const label = text(row?.nombre) ? ` (${text(row.nombre)})` : "";
    try {
      const item = rowToItem(row ?? {}, slug, packName);
      if (seenItems.has(item.id)) throw new Error("está repetido (misma clave y edición)");
      seenItems.add(item.id);
      items.push(item);
    } catch (error) {
      errors.push(`Objeto ${index + 1}${label}: ${error instanceof Error ? error.message : "datos inválidos"}`);
    }
  });
  return { name: packName, slug, spells, subclasses, feats, items, errors };
}

export function parsePackJson(content: string): ParsedPack {
  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch {
    throw new Error("El archivo no es un JSON válido. Revisa comas, comillas y llaves.");
  }
  if (typeof data !== "object" || data === null || (data as Row).formato !== PACK_FORMAT) {
    throw new Error(`Este JSON no es un paquete de Grimorio (debe tener "formato": "${PACK_FORMAT}").`);
  }
  const pack = data as Row;
  const edition = text(pack.edicion) || "2024";
  if (edition !== "2014" && edition !== "2024") throw new Error("La edición del paquete debe ser 2014 o 2024.");
  const rows = Array.isArray(pack.hechizos) ? (pack.hechizos as Row[]) : [];
  const subclassRows = Array.isArray(pack.subclases) ? (pack.subclases as Row[]) : [];
  const featRows = Array.isArray(pack.dotes) ? (pack.dotes as Row[]) : [];
  const itemRows = Array.isArray(pack.objetos) ? (pack.objetos as Row[]) : [];
  if (rows.length === 0 && subclassRows.length === 0 && featRows.length === 0 && itemRows.length === 0)
    throw new Error(
      'El paquete no tiene hechizos, subclases, dotes ni objetos (listas "hechizos", "subclases", "dotes" y "objetos").',
    );
  return buildPack(
    rows,
    text(pack.nombre),
    edition,
    (index) => `Hechizo ${index + 1}`,
    subclassRows,
    featRows,
    itemRows,
  );
}

// ---------- CSV (Google Sheets, Excel: separado por comas o por punto y coma) ----------

export function parseCsv(content: string): string[][] {
  const source = content.replace(/^\uFEFF/, ""); // marca BOM de Excel
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

// Una hoja por tipo: hechizos, subclases, dotes u objetos (se reconoce por sus columnas).
export function parsePackCsv(content: string, name: string, edition: Edition): ParsedPack {
  const [header, ...body] = parseCsv(content);
  if (!header) throw new Error("La hoja está vacía.");
  const columns = header.map((cell) => slugify(cell).replace(/-/g, "_"));
  const kind = detectSheetKind(columns);
  if (!kind || (!columns.includes("nombre") && kind !== "subclasses")) {
    throw new Error(
      "La primera fila debe tener los títulos de las columnas de una plantilla (hechizos, subclases, dotes u objetos).",
    );
  }
  const rows = body
    .map((cells) => Object.fromEntries(columns.map((column, index) => [column, cells[index] ?? ""])))
    .filter((row) => Object.values(row).some((value) => String(value).trim() !== "")); // sin filas vacías
  if (rows.length === 0) throw new Error(`La hoja no tiene ${SHEET_LABELS[kind]} (solo la fila de títulos).`);
  const where = (index: number) => `Fila ${index + 2}`;
  let pack: ParsedPack;
  if (kind === "spells") pack = buildPack(rows, name, edition, where);
  else if (kind === "subclasses") pack = buildPack([], name, edition, where, subclassRowsFromSheet(rows));
  else if (kind === "feats") pack = buildPack([], name, edition, where, [], featRowsFromSheet(rows));
  else pack = buildPack([], name, edition, where, [], [], itemRowsFromSheet(rows));
  return { ...pack, kinds: [kind] };
}

// ---------- Plantillas para descargar ----------

const EXAMPLE_ROWS: Row[] = [
  {
    clave: "chispa-de-ejemplo",
    nombre: "Chispa de ejemplo",
    nivel: 0,
    escuela: "Evocación",
    tiempo: "1 acción",
    alcance: "60 pies",
    componentes: "V, S",
    material: "",
    duracion: "Instantánea",
    concentracion: "no",
    ritual: "no",
    clases: "Mago, Hechicero",
    descripcion: "Hechizo inventado para mostrar el formato. Reemplázalo por los tuyos.",
    niveles_superiores: "El daño aumenta en 1d8 en los niveles 5, 11 y 17.",
    edicion: "",
    tirada: "ataque",
    salvacion: "",
    dados: "1d8",
    tipo_dano: "fuego",
    mitad: "",
    suma_mod: "no",
    extra: "",
    rayos: "",
    dados_por_nivel: "",
    cada_niveles: "",
    rayos_por_nivel: "",
    truco_mejora: "dados",
  },
  {
    clave: "ola-de-ejemplo",
    nombre: "Ola de ejemplo",
    nivel: 2,
    escuela: "Evocación",
    tiempo: "1 acción",
    alcance: "Personal (cono de 30 pies)",
    componentes: "V, S, M",
    material: "una concha",
    duracion: "Instantánea",
    concentracion: "no",
    ritual: "no",
    clases: "Druida",
    descripcion: "Otro hechizo inventado: salvación de Fuerza, 3d6 de daño de trueno, mitad si la supera.",
    niveles_superiores: "El daño aumenta en 1d6 por cada nivel de espacio por encima del 2.",
    edicion: "",
    tirada: "salvación",
    salvacion: "FUE",
    dados: "3d6",
    tipo_dano: "trueno",
    mitad: "sí",
    suma_mod: "",
    extra: "",
    rayos: "",
    dados_por_nivel: "1d6",
    cada_niveles: "1",
    rayos_por_nivel: "",
    truco_mejora: "",
  },
];

const EXAMPLE_SUBCLASSES: Row[] = [
  {
    clave: "senda-de-ejemplo",
    nombre: "Senda de ejemplo",
    clase: "Bárbaro",
    edicion: "",
    descripcion: "Subclase inventada para mostrar el formato. Reemplázala por las tuyas.",
    rasgos: [
      {
        nivel: 3,
        nombre: "Primer rasgo de ejemplo",
        descripcion: "Lo que hace este rasgo, tal como lo dice tu libro.",
      },
      { nivel: 6, nombre: "Segundo rasgo de ejemplo", descripcion: "Otro rasgo. Agrega todos los que tenga." },
    ],
  },
];

export function packTemplateJson(): string {
  return `${JSON.stringify(
    {
      formato: PACK_FORMAT,
      version: 1,
      nombre: "Mis libros",
      edicion: "2024",
      hechizos: EXAMPLE_ROWS,
      subclases: EXAMPLE_SUBCLASSES,
      dotes: EXAMPLE_FEATS,
      objetos: EXAMPLE_ITEMS,
    },
    null,
    2,
  )}\n`;
}

export function packTemplateCsv(): string {
  const escape = (value: unknown) => {
    const cell = text(value);
    return /[",\n;]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
  };
  const lines = [
    PACK_COLUMNS.join(","),
    ...EXAMPLE_ROWS.map((row) => PACK_COLUMNS.map((column) => escape(row[column])).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

// "12 hechizos, 2 subclases y 3 dotes", "1 subclase", "4 objetos"
export function packContents(spells: number, subclasses: number, feats = 0, items = 0): string {
  const parts = [];
  if (spells > 0 || (subclasses === 0 && feats === 0 && items === 0))
    parts.push(`${spells} ${spells === 1 ? "hechizo" : "hechizos"}`);
  if (subclasses > 0) parts.push(`${subclasses} ${subclasses === 1 ? "subclase" : "subclases"}`);
  if (feats > 0) parts.push(`${feats} ${feats === 1 ? "dote" : "dotes"}`);
  if (items > 0) parts.push(`${items} ${items === 1 ? "objeto" : "objetos"}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}` : parts[0];
}
