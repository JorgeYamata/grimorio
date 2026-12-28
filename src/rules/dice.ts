// Motor de dados: entiende fórmulas como "1d20+5", "2d6 + 1d4 - 1" o "d100".
// Las tiradas locales usan el generador criptográfico del navegador (justo, sin patrones).
// Las tiradas de una mesa se hacen en el servidor con la misma estructura (ver supabase/tiradas.sql).

export interface DiceTerm {
  count: number; // cuántos dados
  sides: number; // caras
  sign: 1 | -1; // se suma o se resta
}

export interface ParsedFormula {
  terms: DiceTerm[];
  modifier: number;
}

export type RollMode = "normal" | "advantage" | "disadvantage";

export interface TermResult {
  sides: number;
  sign: 1 | -1;
  rolls: number[]; // todos los dados que se tiraron
  kept: number[]; // los que cuentan (con ventaja/desventaja se queda uno de dos)
}

export interface RollResult {
  terms: TermResult[];
  modifier: number;
  total: number;
  natural: number | null; // valor del d20 que cuenta (para críticos), si la tirada es de un solo d20
}

export const MAX_DICE = 100;
const MAX_TERMS = 10;

// Convierte el texto en dados y un modificador. Lanza un error con un mensaje claro si no se entiende.
export function parseFormula(input: string): ParsedFormula {
  const text = input.toLowerCase().replace(/\s+/g, "");
  if (text === "") throw new Error("Escribe una fórmula, por ejemplo 1d20+5.");
  if (!/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(text)) {
    throw new Error(`No entiendo "${input}". Usa algo como 1d20+5 o 2d6+3.`);
  }

  const terms: DiceTerm[] = [];
  let modifier = 0;
  for (const match of text.matchAll(/([+-]?)(\d*d\d+|\d+)/g)) {
    const sign: 1 | -1 = match[1] === "-" ? -1 : 1;
    const part = match[2];
    if (part.includes("d")) {
      const [countText, sidesText] = part.split("d");
      const count = countText === "" ? 1 : Number(countText);
      const sides = Number(sidesText);
      if (count < 1) throw new Error("Debe haber al menos un dado.");
      if (sides < 2 || sides > 1000) throw new Error("Los dados deben tener entre 2 y 1000 caras.");
      terms.push({ count, sides, sign });
    } else {
      modifier += sign * Number(part);
    }
  }

  if (terms.length === 0) throw new Error("La fórmula necesita al menos un dado, por ejemplo d20.");
  if (terms.length > MAX_TERMS) throw new Error(`Máximo ${MAX_TERMS} grupos de dados.`);
  if (terms.reduce((sum, term) => sum + term.count, 0) > MAX_DICE)
    throw new Error(`Máximo ${MAX_DICE} dados por tirada.`);
  if (Math.abs(modifier) > 1000) throw new Error("El modificador es demasiado grande.");
  return { terms, modifier };
}

// Ventaja y desventaja solo tienen sentido con un solo d20.
export function supportsAdvantage(parsed: ParsedFormula): boolean {
  return parsed.terms.length === 1 && parsed.terms[0].count === 1 && parsed.terms[0].sides === 20;
}

// Número al azar entre 1 y sides, sin sesgo (descarta los valores que harían unos números más probables).
export function cryptoDie(sides: number): number {
  const limit = Math.floor(0x100000000 / sides) * sides;
  const buffer = new Uint32Array(1);
  let value: number;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);
  return (value % sides) + 1;
}

export function rollParsed(parsed: ParsedFormula, mode: RollMode = "normal", die = cryptoDie): RollResult {
  const useMode = supportsAdvantage(parsed) ? mode : "normal";
  const terms = parsed.terms.map((term): TermResult => {
    if (useMode !== "normal") {
      const rolls = [die(20), die(20)];
      const kept = [useMode === "advantage" ? Math.max(...rolls) : Math.min(...rolls)];
      return { sides: 20, sign: term.sign, rolls, kept };
    }
    const rolls = Array.from({ length: term.count }, () => die(term.sides));
    return { sides: term.sides, sign: term.sign, rolls, kept: rolls };
  });
  return summarize(terms, parsed.modifier);
}

export function summarize(terms: TermResult[], modifier: number): RollResult {
  const total = terms.reduce((sum, term) => sum + term.sign * term.kept.reduce((a, b) => a + b, 0), 0) + modifier;
  const single = terms.length === 1 && terms[0].sides === 20 && terms[0].kept.length === 1 ? terms[0].kept[0] : null;
  return { terms, modifier, total, natural: single };
}

export function rollFormula(formula: string, mode: RollMode = "normal", die = cryptoDie): RollResult {
  return rollParsed(parseFormula(formula), mode, die);
}

// "1d20+5" a partir de un bonificador: lo que usan los botones de la hoja.
export function d20Formula(bonus: number): string {
  if (bonus === 0) return "1d20";
  return bonus > 0 ? `1d20+${bonus}` : `1d20${bonus}`;
}

// Texto del desglose: "d20 [7, 15] +5" o "2d6 [3, 4] +1d4 [2] +3".
export function describeBreakdown(result: RollResult): string {
  const parts = result.terms.map((term, index) => {
    const prefix = index === 0 ? (term.sign < 0 ? "−" : "") : term.sign < 0 ? "− " : "+ ";
    const dice =
      term.rolls.length === 2 && term.kept.length === 1 ? `d${term.sides}` : `${term.rolls.length}d${term.sides}`;
    return `${prefix}${dice} [${term.rolls.join(", ")}]`;
  });
  if (result.modifier !== 0)
    parts.push(result.modifier > 0 ? `+ ${result.modifier}` : `− ${Math.abs(result.modifier)}`);
  return parts.join(" ");
}

// critOn: desde qué número es crítico (20; 19 o 18 con Crítico mejorado del Campeón).
export function criticalKind(result: RollResult, critOn = 20): "critical" | "fumble" | null {
  if (result.natural !== null && result.natural >= critOn) return "critical";
  if (result.natural === 1) return "fumble";
  return null;
}
