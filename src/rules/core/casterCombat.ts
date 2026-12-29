import type { Ability, Character, DamageType } from "../../models/character";
import type { Spell, SpellEffect } from "../../models/spell";
import { classLevel, hasSrdSubclass } from "./classCombat";

// Rasgos de las clases lanzadoras y del explorador (SRD) que cambian el daño:
// Explosión agonizante (brujo), Golpes benditos y Golpe divino (clérigo), Furia elemental (druida 2024),
// Afinidad elemental (hechicero dracónico), Evocación potenciada (mago evocador),
// Marca del cazador y Presa del cazador (explorador).

type ChoiceSource = Pick<Character, "classes" | "edition"> & { classChoices?: Record<string, string> };

export interface ClassChoice {
  key: string; // clave en character.classChoices
  title: string;
  hint: string;
  options: { value: string; label: string }[]; // "" = sin elegir
}

const DRAGON_ELEMENTS: { value: DamageType; label: string }[] = [
  { value: "acid", label: "Ácido (negro, cobre)" },
  { value: "cold", label: "Frío (blanco, plata)" },
  { value: "fire", label: "Fuego (rojo, oro, latón)" },
  { value: "lightning", label: "Relámpago (azul, bronce)" },
  { value: "poison", label: "Veneno (verde)" },
];

// Opciones que el personaje puede elegir ahora mismo según sus clases y niveles.
export function classChoicesFor(character: ChoiceSource): ClassChoice[] {
  const choices: ClassChoice[] = [];
  const v2024 = character.edition === "2024";
  if (classLevel(character, "warlock") >= (v2024 ? 1 : 2)) {
    choices.push({
      key: "warlock:agonizingBlast",
      title: "Invocación: Explosión agonizante",
      hint: "Suma tu Carisma al daño de cada rayo de Descarga sobrenatural.",
      options: [
        { value: "", label: "No la tengo" },
        { value: "on", label: "La tengo" },
      ],
    });
  }
  if (v2024 && classLevel(character, "cleric") >= 7) {
    choices.push({
      key: "cleric:blessedStrikes",
      title: "Golpes benditos (clérigo 7)",
      hint: "Golpe divino: +1d8 radiante o necrótico una vez por turno con un arma (2d8 desde nivel 14). Lanzamiento potente: tu Sabiduría al daño de tus trucos.",
      options: [
        { value: "", label: "Sin elegir" },
        { value: "divineStrike", label: "Golpe divino" },
        { value: "potentSpellcasting", label: "Lanzamiento potente" },
      ],
    });
  }
  if (v2024 && classLevel(character, "druid") >= 7) {
    choices.push({
      key: "druid:elementalFury",
      title: "Furia elemental (druida 7)",
      hint: "Golpe primigenio: +1d8 de frío, fuego, relámpago o trueno una vez por turno con un arma o en forma salvaje (2d8 desde nivel 15). Lanzamiento potente: tu Sabiduría al daño de tus trucos.",
      options: [
        { value: "", label: "Sin elegir" },
        { value: "primalStrike", label: "Golpe primigenio" },
        { value: "potentSpellcasting", label: "Lanzamiento potente" },
      ],
    });
  }
  if (hasSrdSubclass(character, "sorcerer") && classLevel(character, "sorcerer") >= 1) {
    choices.push({
      key: "sorcerer:dragonElement",
      title: "Ancestro dracónico",
      hint: "Desde nivel 6, Afinidad elemental suma tu Carisma a una tirada de daño de los conjuros de este tipo.",
      options: [{ value: "", label: "Sin elegir" }, ...DRAGON_ELEMENTS],
    });
  }
  if (hasSrdSubclass(character, "ranger") && classLevel(character, "ranger") >= 3) {
    choices.push({
      key: "ranger:huntersPrey",
      title: "Presa del cazador (Cazador 3)",
      hint: "Asesino de colosos: +1d8 una vez por turno contra un objetivo que ya ha perdido puntos de golpe.",
      options: [
        { value: "", label: "Otra opción" },
        { value: "colossusSlayer", label: "Asesino de colosos" },
      ],
    });
  }
  return choices;
}

const choice = (character: ChoiceSource, key: string) => character.classChoices?.[key] ?? "";

// ¿Es este hechizo? Por la clave del SRD ("srd521:eldritch-blast") o por el nombre en español.
const isSpell = (spell: Pick<Spell, "id" | "name">, key: string, name: string) =>
  spell.id.endsWith(`:${key}`) || spell.name.trim().toLowerCase() === name;

export interface SpellDamageBonus {
  perInstance: number; // se suma a cada rayo (Explosión agonizante)
  flat: number; // se suma una vez a la tirada
  notes: string[];
}

// Lo que suman los rasgos al daño de un hechizo.
export function spellDamageBonus(
  character: ChoiceSource,
  spell: Pick<Spell, "id" | "name" | "level" | "school">,
  effect: Pick<SpellEffect, "resolution" | "damageType">,
  modifiers: Record<Ability, number>,
): SpellDamageBonus {
  const result: SpellDamageBonus = { perInstance: 0, flat: 0, notes: [] };
  if (effect.resolution === "heal" || !effect.damageType) return result;

  if (
    choice(character, "warlock:agonizingBlast") === "on" &&
    isSpell(spell, "eldritch-blast", "descarga sobrenatural")
  ) {
    result.perInstance += modifiers.cha;
    result.notes.push(`Explosión agonizante: ${signed(modifiers.cha)} por rayo`);
  }
  const potent =
    choice(character, "cleric:blessedStrikes") === "potentSpellcasting" ||
    choice(character, "druid:elementalFury") === "potentSpellcasting";
  if (potent && spell.level === 0) {
    result.flat += modifiers.wis;
    result.notes.push(`Lanzamiento potente: ${signed(modifiers.wis)}`);
  }
  if (
    classLevel(character, "sorcerer") >= 6 &&
    hasSrdSubclass(character, "sorcerer") &&
    choice(character, "sorcerer:dragonElement") === effect.damageType
  ) {
    result.flat += modifiers.cha;
    result.notes.push(`Afinidad elemental: ${signed(modifiers.cha)}`);
  }
  if (classLevel(character, "wizard") >= 10 && hasSrdSubclass(character, "wizard") && spell.school === "evocation") {
    result.flat += modifiers.int;
    result.notes.push(`Evocación potenciada: ${signed(modifiers.int)}`);
  }
  return result;
}

const signed = (value: number) => (value >= 0 ? `+${value}` : `${value}`);

export interface WeaponExtra {
  label: string;
  dice: string;
  note: string;
}

// Dados extra de los lanzadores y el explorador al impactar con un arma.
export function casterWeaponExtras(
  character: ChoiceSource & { spellcasting?: Pick<Character["spellcasting"], "concentration"> },
  attack: { ranged: boolean },
): WeaponExtra[] {
  const extras: WeaponExtra[] = [];
  const cleric = classLevel(character, "cleric");
  if (character.edition === "2014" && cleric >= 8 && hasSrdSubclass(character, "cleric")) {
    extras.push({ label: "Golpe divino", dice: cleric >= 14 ? "2d8" : "1d8", note: "radiante, una vez por turno" });
  }
  if (choice(character, "cleric:blessedStrikes") === "divineStrike") {
    extras.push({
      label: "Golpe divino",
      dice: cleric >= 14 ? "2d8" : "1d8",
      note: "radiante o necrótico, una vez por turno",
    });
  }
  const druid = classLevel(character, "druid");
  if (choice(character, "druid:elementalFury") === "primalStrike" && !attack.ranged) {
    extras.push({
      label: "Golpe primigenio",
      dice: druid >= 15 ? "2d8" : "1d8",
      note: "frío, fuego, relámpago o trueno, una vez por turno",
    });
  }
  const concentration = character.spellcasting?.concentration ?? "";
  if (concentration.endsWith(":hunters-mark")) {
    const die = character.edition === "2024" && classLevel(character, "ranger") >= 20 ? "1d10" : "1d6";
    extras.push({ label: "Marca del cazador", dice: die, note: "contra la criatura marcada" });
  }
  if (choice(character, "ranger:huntersPrey") === "colossusSlayer") {
    extras.push({
      label: "Asesino de colosos",
      dice: "1d8",
      note: "una vez por turno, si el objetivo ya perdió puntos de golpe",
    });
  }
  return extras;
}
