import type { ItemEffect } from "../../models/character";
import { abilityLabels, damageTypeLabels, skillLabels } from "../labels";

// Nombres y textos de los efectos de los objetos mágicos.

export type Kind = ItemEffect["kind"];
export type BonusTarget = Extract<ItemEffect, { kind: "bonus" }>["target"];

export const itemEffectKindLabels: Record<Kind, string> = {
  setScore: "Fija una característica",
  bonus: "Bono a un valor",
  advantage: "Ventaja o desventaja",
  resistance: "Resistencia a un daño",
};

export const itemEffectTargetLabels: Record<BonusTarget, string> = {
  ac: "CA",
  save: "Tiradas de salvación",
  attack: "Ataque con armas",
  damage: "Daño con armas",
  initiative: "Iniciativa",
  speed: "Velocidad (pies)",
  spellAttack: "Ataque de conjuro",
  spellDc: "CD de conjuros",
};

export const itemEffectOnLabels = {
  check: "Pruebas",
  save: "Salvaciones",
  attack: "Ataques",
  initiative: "Iniciativa",
} as const;

export function newItemEffect(kind: Kind): ItemEffect {
  switch (kind) {
    case "setScore":
      return { kind, ability: "str", score: 19 };
    case "bonus":
      return { kind, target: "ac", value: 1, condition: "always" };
    case "advantage":
      return { kind, mode: "advantage", on: "check", ability: null, skill: null };
    case "resistance":
      return { kind, damageType: "fire" };
  }
}

// "+1 a CA", "FUE 21", "Resistencia a fuego"…
// "Tiradas de salvación" → "tiradas de salvación" (CA y CD se quedan igual).
const lower = (text: string) => (/^C[AD]\b/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1));

export function describeItemEffect(effect: ItemEffect): string {
  switch (effect.kind) {
    case "setScore":
      return `${abilityLabels[effect.ability].short} ${effect.score}`;
    case "bonus":
      return `${effect.value >= 0 ? "+" : ""}${effect.value} a ${lower(itemEffectTargetLabels[effect.target])}${effect.condition === "unarmored" ? " (sin armadura ni escudo)" : ""}`;
    case "advantage": {
      const what = effect.skill ? skillLabels[effect.skill] : effect.ability ? abilityLabels[effect.ability].long : "";
      return `${effect.mode === "advantage" ? "Ventaja" : "Desventaja"} en ${itemEffectOnLabels[effect.on].toLowerCase()}${what ? ` de ${what}` : ""}`;
    }
    case "resistance":
      return `Resistencia a ${damageTypeLabels[effect.damageType]}`;
  }
}
