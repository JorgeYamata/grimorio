import type { Ability, Character, CharacterClass, Edition, SpellStatus } from "../../models/character";

// Cuántos hechizos (de nivel 1 o más) puede tener cada clase lanzadora.
// prepared = los marca como "Preparado" (y puede cambiarlos) · known = los aprende y siempre puede lanzarlos.
export type SpellLimitKind = "prepared" | "known";

export interface ClassSpellLimit {
  classIndex: number;
  className: string;
  kind: SpellLimitKind;
  count: number;
}

// Tablas por nivel de clase (posición 0 = nivel 1).
const TABLES_2024: Record<string, number[]> = {
  bard: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
  cleric: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
  druid: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
  paladin: [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15],
  ranger: [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15],
  sorcerer: [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
  warlock: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
  wizard: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25],
};

// 2014: hechizos conocidos de las clases que no preparan.
const KNOWN_2014: Record<string, number[]> = {
  bard: [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
  sorcerer: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15],
  warlock: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
  ranger: [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11],
};

// 2014: los que preparan usan modificador + nivel (paladín: + la mitad del nivel), mínimo 1.
const PREPARED_2014: Record<string, { ability: Ability; halfLevel: boolean; from: number }> = {
  cleric: { ability: "wis", halfLevel: false, from: 1 },
  druid: { ability: "wis", halfLevel: false, from: 1 },
  wizard: { ability: "int", halfLevel: false, from: 1 },
  paladin: { ability: "cha", halfLevel: true, from: 2 },
};

const fromTable = (table: number[], level: number) => table[Math.min(level, table.length) - 1] ?? 0;

export function classSpellLimit(
  characterClass: Pick<CharacterClass, "classId" | "level">,
  edition: Edition,
  modifiers: Record<Ability, number>,
): { kind: SpellLimitKind; count: number } | null {
  const { classId, level } = characterClass;
  if (!classId || level < 1) return null;
  if (edition === "2024") {
    const table = TABLES_2024[classId];
    return table ? { kind: "prepared", count: fromTable(table, level) } : null;
  }
  const known = KNOWN_2014[classId];
  if (known) return { kind: "known", count: fromTable(known, level) };
  const prepared = PREPARED_2014[classId];
  if (!prepared) return null;
  if (level < prepared.from) return { kind: "prepared", count: 0 };
  const levels = prepared.halfLevel ? Math.floor(level / 2) : level;
  return { kind: "prepared", count: Math.max(1, modifiers[prepared.ability] + levels) };
}

export function spellLimits(
  character: Pick<Character, "classes" | "edition">,
  modifiers: Record<Ability, number>,
): ClassSpellLimit[] {
  return character.classes.flatMap((characterClass, classIndex) => {
    const limit = classSpellLimit(characterClass, character.edition, modifiers);
    return limit ? [{ classIndex, className: characterClass.name, ...limit }] : [];
  });
}

export interface SpellCounts {
  prepared: { used: number; limit: number } | null; // null = ninguna clase prepara
  known: { used: number; limit: number } | null; // null = ninguna clase "conoce"
  enforceKnown: boolean; // solo se exige si todas las clases lanzadoras son de hechizos conocidos
}

// Cuenta los hechizos de nivel 1 o más. Los "siempre preparados" (de dominio, juramento…) no cuentan.
export function spellCounts(
  entries: { status: SpellStatus; level: number }[],
  limits: Pick<ClassSpellLimit, "kind" | "count">[],
): SpellCounts {
  const leveled = entries.filter((entry) => entry.level > 0 && entry.status !== "always");
  const preparedLimits = limits.filter((limit) => limit.kind === "prepared");
  const knownLimits = limits.filter((limit) => limit.kind === "known");
  const sum = (list: { count: number }[]) => list.reduce((total, limit) => total + limit.count, 0);
  return {
    prepared:
      preparedLimits.length > 0
        ? { used: leveled.filter((entry) => entry.status === "prepared").length, limit: sum(preparedLimits) }
        : null,
    known: knownLimits.length > 0 ? { used: leveled.length, limit: sum(knownLimits) } : null,
    enforceKnown: knownLimits.length > 0 && preparedLimits.length === 0,
  };
}

// ¿Se puede pasar un hechizo a cierto estado? Devuelve el motivo si no.
export function checkStatusChange(
  counts: SpellCounts,
  from: SpellStatus,
  to: SpellStatus,
  level: number,
): string | null {
  if (level === 0 || to !== "prepared" || from === "prepared" || !counts.prepared) return null;
  if (counts.prepared.used >= counts.prepared.limit) {
    return `Ya tienes ${counts.prepared.used} de ${counts.prepared.limit} hechizos preparados. Quita uno de preparados antes de preparar otro.`;
  }
  return null;
}

// ¿Se puede agregar otro hechizo a la lista? Solo se limita a las clases de hechizos conocidos (2014).
export function checkAddSpell(counts: SpellCounts, level: number): string | null {
  if (level === 0 || !counts.enforceKnown || !counts.known) return null;
  if (counts.known.used >= counts.known.limit) {
    return `Ya conoces ${counts.known.used} de ${counts.known.limit} hechizos. Quita uno para aprender otro.`;
  }
  return null;
}
