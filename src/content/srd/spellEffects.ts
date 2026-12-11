import type { Edition } from "../../models/character";
import { spellEffectSchema, type SpellEffect, type SpellEffectInput } from "../../models/spell";

// Tiradas de los hechizos del SRD generados (data/hechizos-srd.json).
// "both" vale para las dos ediciones; "2014" o "2024" la reemplazan en esa edición.
// null = ese hechizo no tiene tiradas en esa edición.
interface EffectEntry {
  both?: SpellEffectInput | null;
  "2014"?: SpellEffectInput | null;
  "2024"?: SpellEffectInput | null;
}

const ENTRIES: Record<string, EffectEntry> = {
  // Trucos
  "acid-splash": { both: { resolution: "save", save: "dex", dice: "1d6", damageType: "acid", cantripScaling: "dice" } },
  "chill-touch": {
    "2014": { resolution: "attack", dice: "1d8", damageType: "necrotic", cantripScaling: "dice" },
    "2024": { resolution: "attack", dice: "1d10", damageType: "necrotic", cantripScaling: "dice" },
  },
  "eldritch-blast": { both: { resolution: "attack", dice: "1d10", damageType: "force", cantripScaling: "instances" } },
  "fire-bolt": { both: { resolution: "attack", dice: "1d10", damageType: "fire", cantripScaling: "dice" } },
  "poison-spray": {
    "2014": { resolution: "save", save: "con", dice: "1d12", damageType: "poison", cantripScaling: "dice" },
    "2024": { resolution: "attack", dice: "1d12", damageType: "poison", cantripScaling: "dice" },
  },
  "produce-flame": { both: { resolution: "attack", dice: "1d8", damageType: "fire", cantripScaling: "dice" } },
  "ray-of-frost": { both: { resolution: "attack", dice: "1d8", damageType: "cold", cantripScaling: "dice" } },
  "sacred-flame": {
    both: { resolution: "save", save: "dex", dice: "1d8", damageType: "radiant", cantripScaling: "dice" },
  },
  "shocking-grasp": { both: { resolution: "attack", dice: "1d8", damageType: "lightning", cantripScaling: "dice" } },
  // El tipo de daño lo elige quien lanza el conjuro.
  "sorcerous-burst": { "2024": { resolution: "attack", dice: "1d8", cantripScaling: "dice" } },
  "starry-wisp": { "2024": { resolution: "attack", dice: "1d8", damageType: "radiant", cantripScaling: "dice" } },
  "vicious-mockery": {
    "2014": { resolution: "save", save: "wis", dice: "1d4", damageType: "psychic", cantripScaling: "dice" },
    "2024": { resolution: "save", save: "wis", dice: "1d6", damageType: "psychic", cantripScaling: "dice" },
  },
};

export function srdSpellEffect(key: string, edition: Edition): SpellEffect | null {
  const entry = ENTRIES[key];
  if (!entry) return null;
  const input = entry[edition] !== undefined ? entry[edition] : entry.both;
  return input ? spellEffectSchema.parse(input) : null;
}

export const SRD_EFFECT_KEYS = Object.keys(ENTRIES);
