// Hojas de cálculo (CSV de Excel o Google Sheets) para subclases, dotes y objetos. Cada hoja se convierte
// en las mismas filas que el JSON del paquete, así se revisan con las mismas reglas.
//
// Efectos y usos se escriben en una celda, separados por ";" y con "campo=valor":
//   ataque_poderoso ataque=-5 dano=10 armas=pesadas; pg_por_nivel valor=1
//   "Bola de fuego" dados=8d6 por_carga=1d6 tipo_dano=fuego salvacion=DES cd=15 mitad=sí
// Las palabras con espacios van entre comillas ("cuerpo a cuerpo") o con guion bajo (cuerpo_a_cuerpo).

type Row = Record<string, unknown>;

export type SheetKind = "spells" | "subclasses" | "feats" | "items";

export const SHEET_LABELS: Record<SheetKind, string> = {
  spells: "hechizos",
  subclasses: "subclases",
  feats: "dotes",
  items: "objetos",
};

// Qué hoja es, por sus columnas.
export function detectSheetKind(columns: string[]): SheetKind | null {
  if (columns.includes("escuela") || (columns.includes("nivel") && columns.includes("tiempo"))) return "spells";
  if (columns.includes("rasgo")) return "subclasses";
  if (columns.includes("requisito")) return "feats";
  if (columns.includes("peso") || columns.includes("armadura_tipo") || columns.includes("usos")) return "items";
  return null;
}

// Separa por un carácter, respetando lo que va entre comillas.
function splitOutsideQuotes(text: string, separator: (char: string) => boolean): string[] {
  const parts: string[] = [];
  let current = "";
  let quoted = false;
  for (const char of text) {
    if (char === '"') {
      quoted = !quoted;
      current += char;
    } else if (!quoted && separator(char)) {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

const unquote = (value: string) =>
  value
    .replace(/^"(.*)"$/, "$1")
    .replace(/_/g, " ")
    .trim();

// "ataque_poderoso ataque=-5 dano=10" → { tipo: "ataque_poderoso", ataque: "-5", dano: "10" }.
// firstKey: a qué campo va la primera palabra sin "=" (tipo en efectos, nombre en usos).
export function parseCellList(text: string, firstKey: "tipo" | "nombre"): Row[] {
  return splitOutsideQuotes(text, (char) => char === ";").map((entry) => {
    const row: Row = {};
    for (const token of splitOutsideQuotes(entry, (char) => /\s/.test(char))) {
      const equals = token.indexOf("=");
      if (equals > 0 && !token.startsWith('"')) {
        row[token.slice(0, equals).trim().toLowerCase()] = unquote(token.slice(equals + 1));
      } else if (row[firstKey] === undefined) {
        row[firstKey] = firstKey === "tipo" ? token.replace(/^"(.*)"$/, "$1") : unquote(token);
      } else {
        throw new Error(`no entiendo «${token}» (usa campo=valor)`);
      }
    }
    return row;
  });
}

const text = (value: unknown) => (value === undefined || value === null ? "" : String(value).trim());

// Subclases: una fila por rasgo; las filas con la misma clave (o nombre) son la misma subclase.
export function subclassRowsFromSheet(rows: Row[]): Row[] {
  const groups = new Map<string, Row>();
  for (const row of rows) {
    const id = text(row.clave) || text(row.nombre);
    if (!id) continue;
    const group = groups.get(id) ?? {
      clave: row.clave,
      nombre: row.nombre,
      clase: row.clase,
      edicion: row.edicion,
      descripcion: row.descripcion,
      rasgos: [] as Row[],
    };
    if (!text(group.descripcion) && text(row.descripcion)) group.descripcion = row.descripcion;
    if (text(row.rasgo))
      (group.rasgos as Row[]).push({ nivel: row.nivel, nombre: row.rasgo, descripcion: row.descripcion_rasgo });
    groups.set(id, group);
  }
  return [...groups.values()];
}

// Dotes: la columna "efectos" usa la escritura corta.
export function featRowsFromSheet(rows: Row[]): Row[] {
  return rows.map((row) => ({ ...row, efectos: text(row.efectos) ? parseCellList(text(row.efectos), "tipo") : [] }));
}

// Objetos: las columnas del arma, la armadura o el escudo se juntan como en el JSON.
export function itemRowsFromSheet(rows: Row[]): Row[] {
  return rows.map((row) => {
    const result: Row = {
      clave: row.clave,
      nombre: row.nombre,
      tipo: row.tipo,
      edicion: row.edicion,
      peso: row.peso,
      valor: row.valor,
      descripcion: row.descripcion,
      sintonizacion: row.sintonizacion,
      propiedades: row.propiedades,
      bono: row.bono,
      cargas: row.cargas,
      recarga: row.recarga,
      efectos: text(row.efectos) ? parseCellList(text(row.efectos), "tipo") : [],
      usos: text(row.usos) ? parseCellList(text(row.usos), "nombre") : [],
    };
    if (text(row.dados)) {
      result.arma = {
        dados: row.dados,
        tipo_dano: row.tipo_dano,
        clase: row.clase,
        distancia: row.distancia,
        alcance: row.alcance,
        sutil: row.sutil,
        versatil: row.versatil,
        arrojadiza: row.arrojadiza,
        maestria: row.maestria,
        dados_extra: row.dados_extra,
        tipo_extra: row.tipo_extra,
      };
    }
    if (text(row.armadura_tipo)) {
      result.armadura = { tipo: row.armadura_tipo, ca: row.ca, sigilo: row.sigilo, fuerza: row.fuerza };
    } else if (text(row.ca)) {
      result.escudo = { ca: row.ca };
    }
    return result;
  });
}

// ---------- Plantillas (ejemplos inventados, no son de ningún libro) ----------

const SUBCLASS_COLUMNS = ["clave", "nombre", "clase", "edicion", "descripcion", "nivel", "rasgo", "descripcion_rasgo"];
const SUBCLASS_EXAMPLE: Row[] = [
  {
    clave: "senda-de-ejemplo",
    nombre: "Senda de ejemplo",
    clase: "Bárbaro",
    descripcion: "Subclase inventada. Una fila por rasgo, con la misma clave.",
    nivel: 3,
    rasgo: "Primer rasgo",
    descripcion_rasgo: "Lo que hace, como lo dice tu libro.",
  },
  { clave: "senda-de-ejemplo", nivel: 6, rasgo: "Segundo rasgo", descripcion_rasgo: "Otro rasgo." },
];

const FEAT_COLUMNS = ["clave", "nombre", "tipo", "edicion", "requisito", "descripcion", "efectos"];
const FEAT_EXAMPLE: Row[] = [
  {
    clave: "golpe-de-ejemplo",
    nombre: "Golpe de ejemplo",
    tipo: "general",
    requisito: "Nivel 4+",
    descripcion: "Dote inventada para mostrar el formato.",
    efectos:
      'ataque_poderoso ataque=-5 dano=10 armas=pesadas; dado_extra nombre="Golpe con el mango" dados=1d4 armas=cuerpo_a_cuerpo',
  },
  {
    clave: "duro-de-ejemplo",
    nombre: "Duro de ejemplo",
    tipo: "general",
    descripcion: "Otra dote inventada.",
    efectos: "pg_por_nivel valor=2; ventaja en=salvaciones caracteristica=CON",
  },
];

const ITEM_COLUMNS = [
  "clave",
  "nombre",
  "tipo",
  "edicion",
  "peso",
  "valor",
  "descripcion",
  "sintonizacion",
  "propiedades",
  "bono",
  "dados",
  "tipo_dano",
  "clase",
  "distancia",
  "alcance",
  "sutil",
  "versatil",
  "arrojadiza",
  "maestria",
  "dados_extra",
  "tipo_extra",
  "armadura_tipo",
  "ca",
  "sigilo",
  "fuerza",
  "efectos",
  "cargas",
  "recarga",
  "usos",
];
const ITEM_EXAMPLE: Row[] = [
  {
    clave: "hacha-de-ejemplo",
    nombre: "Hacha de ejemplo +1",
    tipo: "arma",
    peso: 4,
    propiedades: "Versátil",
    bono: 1,
    dados: "1d8",
    tipo_dano: "cortante",
    clase: "marcial",
    versatil: "1d10",
    maestria: "derribar",
    dados_extra: "1d6",
    tipo_extra: "frío",
  },
  {
    clave: "cota-de-ejemplo",
    nombre: "Cota de ejemplo",
    tipo: "armadura",
    peso: 40,
    sintonizacion: "sí",
    bono: 1,
    armadura_tipo: "pesada",
    ca: 16,
    sigilo: "desventaja",
    fuerza: 13,
    efectos: "resistencia dano=fuego",
  },
  {
    clave: "baston-de-ejemplo",
    nombre: "Bastón de ejemplo",
    tipo: "magico",
    sintonizacion: "sí",
    efectos: "cd_conjuros valor=1",
    cargas: 5,
    recarga: "1d4+1",
    usos: '"Rayo de hielo" dados=4d6 por_carga=1d6 tipo_dano=frío salvacion=CON cd=15 mitad=sí',
  },
  {
    clave: "tonico-de-ejemplo",
    nombre: "Tónico de ejemplo",
    tipo: "consumible",
    peso: 0.5,
    usos: "Beber cargas=0 dados=3d4+3 tipo=curación",
  },
];

function toCsv(columns: string[], rows: Row[]): string {
  const escape = (value: unknown) => {
    const cell = text(value);
    return /[",\n;]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
  };
  const lines = [columns.join(","), ...rows.map((row) => columns.map((column) => escape(row[column])).join(","))];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export const sheetTemplateSubclasses = () => toCsv(SUBCLASS_COLUMNS, SUBCLASS_EXAMPLE);
export const sheetTemplateFeats = () => toCsv(FEAT_COLUMNS, FEAT_EXAMPLE);
export const sheetTemplateItems = () => toCsv(ITEM_COLUMNS, ITEM_EXAMPLE);
