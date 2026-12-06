import type { Character } from "../../models/character";

// Especies con Dureza enana: +1 PG máximo por nivel (Enano de las colinas 2014, Enano 2024).
const DWARVEN_TOUGHNESS = new Set(["srd51:hill-dwarf", "srd521:dwarf"]);

type HpSource = Pick<Character, "feats" | "classes" | "speciesId">;

export const totalLevel = (classes: Pick<Character["classes"][number], "level">[]) =>
  classes.reduce((sum, characterClass) => sum + characterClass.level, 0);

export interface HpBonusPart {
  source: string;
  amount: number;
}

// De dónde salen los PG extra (para mostrarlo en la hoja).
export function hpBonusParts(character: HpSource, proficiencyBonus = 0): HpBonusPart[] {
  const level = totalLevel(character.classes);
  const parts: HpBonusPart[] = [];
  for (const feat of character.feats) {
    let amount = 0;
    for (const effect of feat.effects) {
      const value = effect.value + (effect.addProficiency ? proficiencyBonus : 0);
      if (effect.target === "hp") amount += value;
      if (effect.target === "hpPerLevel") amount += value * level;
    }
    if (amount !== 0) parts.push({ source: feat.name, amount });
  }
  if (character.speciesId && DWARVEN_TOUGHNESS.has(character.speciesId)) {
    parts.push({ source: "Dureza enana", amount: level });
  }
  return parts;
}

export const hpBonus = (character: HpSource, proficiencyBonus = 0) =>
  hpBonusParts(character, proficiencyBonus).reduce((sum, part) => sum + part.amount, 0);

// Ajusta los PG máximos guardados cuando cambia el bono (dote nueva, subir de nivel, cambiar de especie…).
// Si el bono sube, los PG actuales suben lo mismo; si baja, solo se recortan al nuevo máximo.
export function withHpBonus<T extends HpSource & Pick<Character, "combat" | "hpBonusApplied">>(
  character: T,
  proficiencyBonus = 0,
): T {
  const target = hpBonus(character, proficiencyBonus);
  const delta = target - (character.hpBonusApplied ?? 0);
  if (delta === 0) return character;
  const hpMax = Math.max(1, character.combat.hpMax + delta);
  const hpCurrent = Math.min(hpMax, Math.max(0, character.combat.hpCurrent + Math.max(0, delta)));
  return { ...character, combat: { ...character.combat, hpMax, hpCurrent }, hpBonusApplied: target };
}
