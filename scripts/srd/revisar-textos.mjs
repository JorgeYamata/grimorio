// Revisión automática de los textos del SRD en español.
//
// Busca lo que a ojo tomaría horas:
//   - palabras en inglés que se quedaron sin traducir,
//   - errores de formato (espacios dobles, espacio antes de la coma, palabras repetidas, paréntesis sin cerrar),
//   - posibles erratas: palabras que no están en el diccionario de español y aparecen 1 o 2 veces.
//
// Uso (desde la carpeta del proyecto):
//   node scripts/srd/revisar-textos.mjs                  resumen por tipo
//   node scripts/srd/revisar-textos.mjs --todo           todos los casos
//   node scripts/srd/revisar-textos.mjs --solo hechizos  (hechizos | monstruos | subclases | personaje)
// Para las erratas hace falta el diccionario (no se guarda en package.json):
//   npm install --no-save nspell dictionary-es
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DATA = join(ROOT, "src/content/srd/data");
const TS_FILES = ["classFeatures.ts", "species.ts", "backgrounds.ts", "feats.ts", "classes.ts", "weapons.ts"];
const SKIP_KEYS = new Set(["id", "key", "image", "edition", "classId", "school", "type", "size", "classes"]);

const args = process.argv.slice(2);
const showAll = args.includes("--todo");
const only = args.includes("--solo") ? args[args.indexOf("--solo") + 1] : null;

function* jsonTexts(label, file) {
  const items = JSON.parse(readFileSync(join(DATA, file), "utf8"));
  function* walk(value, where) {
    if (typeof value === "string") {
      if (value.length > 2) yield [where, value];
    } else if (Array.isArray(value)) {
      for (const item of value) yield* walk(item, where);
    } else if (value && typeof value === "object") {
      for (const [key, item] of Object.entries(value)) if (!SKIP_KEYS.has(key)) yield* walk(item, `${where}.${key}`);
    }
  }
  for (const item of items) {
    for (const [where, text] of walk(item, ""))
      yield [`${label} ${item.edition ?? ""} · ${item.name ?? item.key}${where}`, text];
  }
}

// Las cadenas de texto de un archivo .ts (con el analizador de TypeScript, sin confundir código con texto).
function* tsTexts(file) {
  const path = join(ROOT, "src/content/srd", file);
  const source = ts.createSourceFile(file, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  const found = [];
  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const text = node.text;
      if (text.includes(" ") && text.length > 8) {
        const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        found.push([`${file}:${line}`, text]);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  yield* found;
}

const SOURCES = {
  hechizos: () => jsonTexts("Hechizo", "hechizos-srd.json"),
  monstruos: () => jsonTexts("Monstruo", "monstruos-srd.json"),
  subclases: () => jsonTexts("Subclase", "subclases-srd.json"),
  personaje: function* () {
    for (const file of TS_FILES) yield* tsTexts(file);
  },
};

const ENGLISH =
  /\b(the|and|with|your|you|creature|creatures|feet|foot|damage|hit points|saving throw|attack roll|target|spell|level|each|within|which|that|this|must|can't|isn't|doesn't|bonus action|reaction|until|against|minute|hour)\b/gi;
const FORMAT = [
  ["espacio doble", /\S {2,}\S/],
  ["espacio antes de signo", /\s[,.;:)](?!\d)/],
  ["falta espacio después de coma o punto y coma", /[a-záéíóúñ][,;](?=[A-Za-zÁÉÍÓÚÑáéíóúñ])/],
  ["palabra repetida", /\b([a-záéíóúñ]{2,}) \1\b/i],
  ["dos puntos seguidos", /(?<!\.)\.\.(?!\.)/],
  ["espacio al inicio o al final", /^\s|\s$/],
];

const texts = [];
for (const [name, make] of Object.entries(SOURCES)) {
  if (only && name !== only) continue;
  for (const [where, text] of make()) texts.push({ name, where, text });
}

const issues = new Map();
const add = (label, where, text, note) => {
  if (!issues.has(label)) issues.set(label, []);
  issues.get(label).push({ where, text, note });
};

for (const { where, text } of texts) {
  const english = [...new Set((text.match(ENGLISH) ?? []).map((word) => word.toLowerCase()))];
  if (english.length >= 2 || english.some((word) => ["the", "feet", "creature", "damage", "your"].includes(word))) {
    add("inglés sin traducir", where, text, english.join(", "));
  }
  for (const [label, pattern] of FORMAT) {
    const match = text.match(pattern);
    if (match) add(label, where, text, match[0].trim() || "·");
  }
  const open = (text.match(/\(/g) ?? []).length;
  const close = (text.match(/\)/g) ?? []).length;
  if (open !== close) add("paréntesis sin cerrar", where, text, `${open} «(» y ${close} «)»`);
}

// Erratas: palabras fuera del diccionario que casi no se repiten (las que se repiten suelen ser términos de D&D).
try {
  const { default: nspell } = await import("nspell");
  const { default: dictionary } = await import("dictionary-es");
  const spell = nspell(dictionary);
  const counts = new Map();
  const firstSeen = new Map();
  for (const { where, text } of texts) {
    for (const word of text.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{4,}/g) ?? []) {
      if (word !== word.toLowerCase() && word !== word[0] + word.slice(1).toLowerCase()) continue; // siglas
      const key = word.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
      if (!firstSeen.has(key)) firstSeen.set(key, { where, text, word });
    }
  }
  for (const [key, count] of counts) {
    if (count > 2) continue;
    const { where, text, word } = firstSeen.get(key);
    if (spell.correct(key) || spell.correct(word)) continue;
    const suggestions = spell.suggest(key).slice(0, 2);
    if (suggestions.length === 0) continue; // nombres propios y términos inventados no tienen sugerencia
    add("posible errata", where, text, `«${word}» ¿${suggestions.join(" / ")}?`);
  }
} catch {
  console.log("(Sin diccionario: se saltan las erratas. Instálalo con: npm install --no-save nspell dictionary-es)\n");
}

console.log(`Textos revisados: ${texts.length}\n`);
for (const [label, cases] of [...issues].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`== ${label}: ${cases.length}`);
  for (const { where, text, note } of showAll ? cases : cases.slice(0, 8)) {
    const snippet = text.length < 150 ? text : `${text.slice(0, 147)}…`;
    console.log(`   [${note}] ${where}\n      ${snippet.replace(/\n/g, " ⏎ ")}`);
  }
  if (!showAll && cases.length > 8) console.log(`   … y ${cases.length - 8} más (usa --todo)`);
  console.log("");
}
