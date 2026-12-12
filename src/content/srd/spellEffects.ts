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
  // Nivel 1
  "burning-hands": {
    both: { resolution: "save", save: "dex", halfOnSave: true, dice: "3d6", damageType: "fire", upcastDice: "1d6" },
  },
  // El tipo de daño lo elige quien lanza el conjuro.
  "chromatic-orb": { "2024": { resolution: "attack", dice: "3d8", upcastDice: "1d8" } },
  "cure-wounds": {
    "2014": { resolution: "heal", dice: "1d8", addModifier: true, upcastDice: "1d8" },
    "2024": { resolution: "heal", dice: "2d8", addModifier: true, upcastDice: "2d8" },
  },
  "dissonant-whispers": {
    "2024": {
      resolution: "save",
      save: "wis",
      halfOnSave: true,
      dice: "3d6",
      damageType: "psychic",
      upcastDice: "1d6",
    },
  },
  // Daño extra al impactar con el arma: se tira sin ataque.
  "divine-smite": { "2024": { resolution: "auto", dice: "2d8", damageType: "radiant", upcastDice: "1d8" } },
  "guiding-bolt": { both: { resolution: "attack", dice: "4d6", damageType: "radiant", upcastDice: "1d6" } },
  "healing-word": {
    "2014": { resolution: "heal", dice: "1d4", addModifier: true, upcastDice: "1d4" },
    "2024": { resolution: "heal", dice: "2d4", addModifier: true, upcastDice: "2d4" },
  },
  "hellish-rebuke": {
    both: { resolution: "save", save: "dex", halfOnSave: true, dice: "2d10", damageType: "fire", upcastDice: "1d10" },
  },
  // Solo el daño perforante del impacto; la explosión de frío se tira aparte.
  "ice-knife": { "2024": { resolution: "attack", dice: "1d10", damageType: "piercing" } },
  "inflict-wounds": {
    "2014": { resolution: "attack", dice: "3d10", damageType: "necrotic", upcastDice: "1d10" },
    "2024": {
      resolution: "save",
      save: "con",
      halfOnSave: true,
      dice: "2d10",
      damageType: "necrotic",
      upcastDice: "1d10",
    },
  },
  "magic-missile": {
    both: { resolution: "auto", dice: "1d4", bonus: 1, damageType: "force", instances: 3, upcastInstances: 1 },
  },
  "ray-of-sickness": { "2024": { resolution: "attack", dice: "2d8", damageType: "poison", upcastDice: "1d8" } },
  "searing-smite": { "2024": { resolution: "auto", dice: "1d6", damageType: "fire", upcastDice: "1d6" } },
  thunderwave: {
    both: { resolution: "save", save: "con", halfOnSave: true, dice: "2d8", damageType: "thunder", upcastDice: "1d8" },
  },
  // Nivel 2
  "acid-arrow": { both: { resolution: "attack", dice: "4d4", damageType: "acid", upcastDice: "1d4" } },
  "branding-smite": { "2014": { resolution: "auto", dice: "2d6", damageType: "radiant", upcastDice: "1d6" } },
  // El tipo de daño lo elige quien recibe el conjuro.
  "dragons-breath": { "2024": { resolution: "save", save: "dex", halfOnSave: true, dice: "3d6", upcastDice: "1d6" } },
  "flame-blade": {
    "2014": { resolution: "attack", dice: "3d6", damageType: "fire", upcastDice: "1d6", upcastEvery: 2 },
    "2024": { resolution: "attack", dice: "3d6", addModifier: true, damageType: "fire", upcastDice: "1d6" },
  },
  "flaming-sphere": {
    both: { resolution: "save", save: "dex", halfOnSave: true, dice: "2d6", damageType: "fire", upcastDice: "1d6" },
  },
  "heat-metal": { both: { resolution: "auto", dice: "2d8", damageType: "fire", upcastDice: "1d8" } },
  "hold-person": { both: { resolution: "save", save: "wis" } },
  "mind-spike": {
    "2024": {
      resolution: "save",
      save: "wis",
      halfOnSave: true,
      dice: "3d8",
      damageType: "psychic",
      upcastDice: "1d8",
    },
  },
  moonbeam: {
    both: {
      resolution: "save",
      save: "con",
      halfOnSave: true,
      dice: "2d10",
      damageType: "radiant",
      upcastDice: "1d10",
    },
  },
  "phantasmal-force": {
    "2014": { resolution: "auto", dice: "1d6", damageType: "psychic" },
    "2024": { resolution: "auto", dice: "2d8", damageType: "psychic" },
  },
  "prayer-of-healing": {
    "2014": { resolution: "heal", dice: "2d8", addModifier: true, upcastDice: "1d8" },
    "2024": { resolution: "heal", dice: "2d8", upcastDice: "1d8" },
  },
  "scorching-ray": {
    both: { resolution: "attack", dice: "2d6", damageType: "fire", instances: 3, upcastInstances: 1 },
  },
  shatter: {
    both: { resolution: "save", save: "con", halfOnSave: true, dice: "3d8", damageType: "thunder", upcastDice: "1d8" },
  },
  "shining-smite": { "2024": { resolution: "auto", dice: "2d6", damageType: "radiant", upcastDice: "1d6" } },
  // Daño por cada 1,5 m (5 pies) que recorre la criatura.
  "spike-growth": { both: { resolution: "auto", dice: "2d4", damageType: "piercing" } },
  "spiritual-weapon": {
    "2014": {
      resolution: "attack",
      dice: "1d8",
      addModifier: true,
      damageType: "force",
      upcastDice: "1d8",
      upcastEvery: 2,
    },
    "2024": { resolution: "attack", dice: "1d8", addModifier: true, damageType: "force", upcastDice: "1d8" },
  },
  // Nivel 3
  "call-lightning": {
    both: {
      resolution: "save",
      save: "dex",
      halfOnSave: true,
      dice: "3d10",
      damageType: "lightning",
      upcastDice: "1d10",
    },
  },
  "conjure-animals": {
    "2024": { resolution: "save", save: "dex", dice: "3d10", damageType: "slashing", upcastDice: "1d10" },
  },
  fireball: {
    both: { resolution: "save", save: "dex", halfOnSave: true, dice: "8d6", damageType: "fire", upcastDice: "1d6" },
  },
  // Runa explosiva; el tipo de daño se elige al crear el glifo.
  "glyph-of-warding": { both: { resolution: "save", save: "dex", halfOnSave: true, dice: "5d8", upcastDice: "1d8" } },
  "lightning-bolt": {
    both: {
      resolution: "save",
      save: "dex",
      halfOnSave: true,
      dice: "8d6",
      damageType: "lightning",
      upcastDice: "1d6",
    },
  },
  "mass-healing-word": {
    "2014": { resolution: "heal", dice: "1d4", addModifier: true, upcastDice: "1d4" },
    "2024": { resolution: "heal", dice: "2d4", addModifier: true, upcastDice: "1d4" },
  },
  "spirit-guardians": {
    both: { resolution: "save", save: "wis", halfOnSave: true, dice: "3d8", damageType: "radiant", upcastDice: "1d8" },
  },
  "vampiric-touch": { both: { resolution: "attack", dice: "3d6", damageType: "necrotic", upcastDice: "1d6" } },
  "wind-wall": {
    "2014": { resolution: "save", save: "str", halfOnSave: true, dice: "3d8", damageType: "bludgeoning" },
    "2024": { resolution: "save", save: "str", halfOnSave: true, dice: "4d8", damageType: "bludgeoning" },
  },
  // Nivel 4
  "black-tentacles": {
    "2014": { resolution: "auto", dice: "3d6", damageType: "bludgeoning" },
    "2024": { resolution: "save", save: "str", dice: "3d6", damageType: "bludgeoning" },
  },
  blight: {
    both: { resolution: "save", save: "con", halfOnSave: true, dice: "8d8", damageType: "necrotic", upcastDice: "1d8" },
  },
  // Daño extra al impactar a una criatura en la emanación; el tipo se elige al atacar.
  "conjure-minor-elementals": { "2024": { resolution: "auto", dice: "2d8", upcastDice: "1d8" } },
  "conjure-woodland-beings": {
    "2024": { resolution: "save", save: "wis", halfOnSave: true, dice: "5d8", damageType: "force", upcastDice: "1d8" },
  },
  "faithful-hound": {
    "2014": { resolution: "attack", dice: "4d8", damageType: "piercing" },
    "2024": { resolution: "save", save: "dex", dice: "4d8", damageType: "force" },
  },
  "fire-shield": { both: { resolution: "auto", dice: "2d8", damageType: "fire" } },
  "phantasmal-killer": {
    "2014": { resolution: "save", save: "wis", dice: "4d10", damageType: "psychic", upcastDice: "1d10" },
    "2024": {
      resolution: "save",
      save: "wis",
      halfOnSave: true,
      dice: "4d10",
      damageType: "psychic",
      upcastDice: "1d10",
    },
  },
  "vitriolic-sphere": {
    "2024": { resolution: "save", save: "dex", halfOnSave: true, dice: "10d4", damageType: "acid", upcastDice: "2d4" },
  },
  "wall-of-fire": {
    both: { resolution: "save", save: "dex", halfOnSave: true, dice: "5d8", damageType: "fire", upcastDice: "1d8" },
  },
  // Nivel 5
  // Puño cerrado.
  "arcane-hand": {
    "2014": { resolution: "attack", dice: "4d8", damageType: "force", upcastDice: "2d8" },
    "2024": { resolution: "attack", dice: "5d8", damageType: "force", upcastDice: "2d8" },
  },
  cloudkill: {
    both: { resolution: "save", save: "con", halfOnSave: true, dice: "5d8", damageType: "poison", upcastDice: "1d8" },
  },
  "cone-of-cold": {
    both: { resolution: "save", save: "con", halfOnSave: true, dice: "8d8", damageType: "cold", upcastDice: "1d8" },
  },
  // El tipo de daño depende del elemento elegido.
  "conjure-elemental": { "2024": { resolution: "save", save: "dex", dice: "8d8", upcastDice: "1d8" } },
  contagion: { "2024": { resolution: "save", save: "con", dice: "11d8", damageType: "necrotic" } },
  // Mitad del daño es de fuego y mitad radiante.
  "flame-strike": {
    "2014": { resolution: "save", save: "dex", halfOnSave: true, dice: "8d6", upcastDice: "1d6" },
    "2024": { resolution: "save", save: "dex", halfOnSave: true, dice: "10d6", upcastDice: "2d6" },
  },
  "insect-plague": {
    both: {
      resolution: "save",
      save: "con",
      halfOnSave: true,
      dice: "4d10",
      damageType: "piercing",
      upcastDice: "1d10",
    },
  },
  "mass-cure-wounds": {
    "2014": { resolution: "heal", dice: "3d8", addModifier: true, upcastDice: "1d8" },
    "2024": { resolution: "heal", dice: "5d8", addModifier: true, upcastDice: "1d8" },
  },
  // Nivel 6
  "blade-barrier": {
    "2014": { resolution: "save", save: "dex", halfOnSave: true, dice: "6d10", damageType: "slashing" },
    "2024": { resolution: "save", save: "dex", halfOnSave: true, dice: "6d10", damageType: "force" },
  },
  "chain-lightning": {
    both: { resolution: "save", save: "dex", halfOnSave: true, dice: "10d8", damageType: "lightning" },
  },
  "circle-of-death": {
    "2014": {
      resolution: "save",
      save: "con",
      halfOnSave: true,
      dice: "8d6",
      damageType: "necrotic",
      upcastDice: "2d6",
    },
    "2024": {
      resolution: "save",
      save: "con",
      halfOnSave: true,
      dice: "8d8",
      damageType: "necrotic",
      upcastDice: "2d8",
    },
  },
  "conjure-fey": {
    "2024": { resolution: "attack", dice: "3d12", addModifier: true, damageType: "psychic", upcastDice: "2d12" },
  },
  disintegrate: {
    both: { resolution: "save", save: "dex", dice: "10d6", bonus: 40, damageType: "force", upcastDice: "3d6" },
  },
  // El tipo (radiante o necrótico) se elige al lanzar.
  forbiddance: { both: { resolution: "auto", dice: "5d10" } },
  "freezing-sphere": {
    both: { resolution: "save", save: "con", halfOnSave: true, dice: "10d6", damageType: "cold", upcastDice: "1d6" },
  },
  harm: { both: { resolution: "save", save: "con", halfOnSave: true, dice: "14d6", damageType: "necrotic" } },
  sunbeam: { both: { resolution: "save", save: "con", halfOnSave: true, dice: "6d8", damageType: "radiant" } },
  "wall-of-ice": {
    both: { resolution: "save", save: "dex", halfOnSave: true, dice: "10d6", damageType: "cold", upcastDice: "2d6" },
  },
  "wall-of-thorns": {
    both: { resolution: "save", save: "dex", halfOnSave: true, dice: "7d8", damageType: "piercing", upcastDice: "1d8" },
  },
  // Nivel 7
  "arcane-sword": {
    "2014": { resolution: "attack", dice: "3d10", damageType: "force" },
    "2024": { resolution: "attack", dice: "4d12", addModifier: true, damageType: "force" },
  },
  "conjure-celestial": {
    "2024": {
      resolution: "save",
      save: "dex",
      halfOnSave: true,
      dice: "6d12",
      damageType: "radiant",
      upcastDice: "1d12",
    },
  },
  // Daño base; aumenta 1d6 por cada turno que la cuenta no estalla.
  "delayed-blast-fireball": {
    both: { resolution: "save", save: "dex", halfOnSave: true, dice: "12d6", damageType: "fire", upcastDice: "1d6" },
  },
  "finger-of-death": {
    both: { resolution: "save", save: "con", halfOnSave: true, dice: "7d8", bonus: 30, damageType: "necrotic" },
  },
  "fire-storm": { both: { resolution: "save", save: "dex", halfOnSave: true, dice: "7d10", damageType: "fire" } },
  // El tipo de daño depende del color del rayo (1d8).
  "prismatic-spray": {
    "2014": { resolution: "save", save: "dex", halfOnSave: true, dice: "10d6" },
    "2024": { resolution: "save", save: "dex", halfOnSave: true, dice: "12d6" },
  },
  regenerate: { both: { resolution: "heal", dice: "4d8", bonus: 15 } },
  // Símbolo de Muerte.
  symbol: { both: { resolution: "save", save: "con", halfOnSave: true, dice: "10d10", damageType: "necrotic" } },
  // Nivel 8
  befuddlement: {
    "2024": { resolution: "save", save: "int", halfOnSave: true, dice: "10d12", damageType: "psychic" },
  },
  feeblemind: { "2014": { resolution: "save", save: "int", dice: "4d6", damageType: "psychic" } },
  "incendiary-cloud": {
    both: { resolution: "save", save: "dex", halfOnSave: true, dice: "10d8", damageType: "fire" },
  },
  sunburst: { both: { resolution: "save", save: "con", halfOnSave: true, dice: "12d6", damageType: "radiant" } },
  tsunami: {
    "2024": { resolution: "save", save: "str", halfOnSave: true, dice: "6d10", damageType: "bludgeoning" },
  },
  // Nivel 9
  // Mitad del daño es de fuego y mitad contundente.
  "meteor-swarm": { both: { resolution: "save", save: "dex", halfOnSave: true, dice: "40d6" } },
  // Solo si el objetivo tiene más de 100 puntos de golpe; si no, muere.
  "power-word-kill": { "2024": { resolution: "auto", dice: "12d12", damageType: "psychic" } },
  weird: {
    "2014": { resolution: "save", save: "wis", dice: "4d10", damageType: "psychic" },
    "2024": { resolution: "save", save: "wis", halfOnSave: true, dice: "10d10", damageType: "psychic" },
  },
};

export function srdSpellEffect(key: string, edition: Edition): SpellEffect | null {
  const entry = ENTRIES[key];
  if (!entry) return null;
  const input = entry[edition] !== undefined ? entry[edition] : entry.both;
  return input ? spellEffectSchema.parse(input) : null;
}

export const SRD_EFFECT_KEYS = Object.keys(ENTRIES);
