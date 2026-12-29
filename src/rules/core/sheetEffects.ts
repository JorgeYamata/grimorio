import type { ResourceDefinition } from "../../content/srd/classFeatures";
import { findSubclass } from "../../content/subclassOptions";
import type { Ability, Character, DamageType, SkillId } from "../../models/character";
import type { CustomSubclass, SubclassEffect } from "../../models/subclass";
import { activeItemEffects } from "./itemEffects";

// Motor de efectos de la hoja: junta lo que hacen los rasgos que el personaje ya tiene (por ahora, los de
// las subclases con efectos: del asistente o de paquetes) para que computeStats, los ataques, los recursos
// y los PG los apliquen solos.

export interface ActiveEffect {
  source: string; // nombre del rasgo
  subclassId: string;
  classIndex: number;
  classLevel: number;
  effect: SubclassEffect;
}

type EffectSource = Pick<Character, "classes" | "edition"> & {
  inventory?: Character["inventory"];
  feats?: Character["feats"];
};

export function activeEffects(character: EffectSource, custom: CustomSubclass[]): ActiveEffect[] {
  return [...subclassEffects(character, custom), ...itemAdvantages(character)];
}

// La ventaja o desventaja de los objetos mágicos activos (el resto de sus efectos los suma itemModifiers).
function itemAdvantages(character: EffectSource): ActiveEffect[] {
  return activeItemEffects(character).flatMap(({ source, itemId, effect }) =>
    effect.kind === "advantage"
      ? [{ source, subclassId: `item:${itemId}`, classIndex: -1, classLevel: 0, effect }]
      : [],
  );
}

function subclassEffects(character: EffectSource, custom: CustomSubclass[]): ActiveEffect[] {
  return character.classes.flatMap((characterClass, classIndex) => {
    const subclass = findSubclass(characterClass.classId, character.edition, characterClass.subclass, custom);
    if (!subclass) return [];
    return subclass.features
      .filter((feature) => feature.level <= characterClass.level)
      .flatMap((feature) =>
        ((feature as { effects?: SubclassEffect[] }).effects ?? []).map((effect) => ({
          source: feature.name,
          subclassId: subclass.key,
          classIndex,
          classLevel: characterClass.level,
          effect,
        })),
      );
  });
}

export interface EffectSummary {
  saves: Set<Ability>;
  skills: Map<SkillId, "proficient" | "expertise">;
  bonus: { ac: number; attack: number; damage: number; save: number; initiative: number; speed: number };
  proficiencies: { text: string; source: string }[];
  extraDamage: { dice: string; damageType: DamageType | null; note: string; source: string }[];
  alwaysPrepared: { name: string; source: string }[];
}

// Suma todo para la hoja. armored: si lleva armadura puesta (para los bonos "solo con armadura").
export function summarizeEffects(effects: ActiveEffect[], proficiencyBonus: number, armored: boolean): EffectSummary {
  const summary: EffectSummary = {
    saves: new Set(),
    skills: new Map(),
    bonus: { ac: 0, attack: 0, damage: 0, save: 0, initiative: 0, speed: 0 },
    proficiencies: [],
    extraDamage: [],
    alwaysPrepared: [],
  };
  for (const { effect, source } of effects) {
    switch (effect.kind) {
      case "save":
        summary.saves.add(effect.ability);
        break;
      case "skill": {
        const current = summary.skills.get(effect.skill);
        if (effect.expertise || current !== "expertise")
          summary.skills.set(effect.skill, effect.expertise ? "expertise" : "proficient");
        break;
      }
      case "bonus":
        if (effect.condition === "armored" && !armored) break;
        summary.bonus[effect.target] += effect.value + (effect.addProficiency ? proficiencyBonus : 0);
        break;
      case "proficiency":
        summary.proficiencies.push({ text: effect.text, source });
        break;
      case "extraDamage":
        summary.extraDamage.push({ dice: effect.dice, damageType: effect.damageType, note: effect.note, source });
        break;
      case "spells":
        for (const name of effect.spells) summary.alwaysPrepared.push({ name, source });
        break;
      default:
        break; // recursos, PG y "otro" se aplican en sus propios lugares
    }
  }
  return summary;
}

// PG máximos extra de las subclases: por cada nivel de la clase que da el rasgo.
export function effectHitPoints(effects: ActiveEffect[]): { source: string; amount: number }[] {
  return effects.flatMap(({ effect, source, classLevel }) =>
    effect.kind === "hp" ? [{ source, amount: effect.perLevel * classLevel }] : [],
  );
}

// "Furia del trueno" → "furia-del-trueno": parte de la clave con que se guardan sus usos gastados.
const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export interface EffectResource {
  key: string; // "sub:<subclase>:<recurso>"
  classIndex: number;
  definition: ResourceDefinition;
}

// Los recursos de las subclases, con la misma forma que los de clase (así usan el mismo panel y descansos).
export function effectResources(effects: ActiveEffect[]): EffectResource[] {
  return effects.flatMap(({ effect, subclassId, classIndex }) => {
    if (effect.kind !== "resource") return [];
    const definition: ResourceDefinition = {
      id: slug(effect.name),
      name: effect.name,
      recharge: effect.recharge,
      uses:
        effect.uses === "fixed"
          ? { kind: "table", table: [[1, effect.fixed]] }
          : effect.uses === "proficiency"
            ? { kind: "proficiency" }
            : { kind: "ability", ability: effect.ability, min: 1 },
      actions: effect.dice ? [{ label: "Usar", dice: [[1, effect.dice]] }] : undefined,
    };
    return [{ key: `sub:${subclassId}:${definition.id}`, classIndex, definition }];
  });
}
