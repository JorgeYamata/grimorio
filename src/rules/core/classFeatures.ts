import {
  findProgression,
  type ClassFeature,
  type ResourceAction,
  type ResourceDefinition,
  type UsesRule,
} from "../../content/srd/classFeatures";
import type { SubclassFeature } from "../../content/srd/subclasses";
import { findSubclass } from "../../content/subclassOptions";
import { getCustomSubclasses } from "../../content/customContent";
import type { Ability, Character, CharacterClass, Edition } from "../../models/character";
import type { CustomSubclass } from "../../models/subclass";
import { activeEffects, effectResources } from "./sheetEffects";
import { withBonus } from "./attacks";

type ClassRef = Pick<CharacterClass, "classId" | "name" | "level" | "subclass">;

// Máximo de usos de un recurso en cierto nivel de clase. 0 = todavía no lo tiene.
export function resourceMax(
  rule: UsesRule,
  classLevel: number,
  modifiers: Record<Ability, number>,
  proficiencyBonus = 0,
): number {
  switch (rule.kind) {
    case "table": {
      let uses = 0;
      for (const [level, value] of rule.table) if (classLevel >= level) uses = value;
      return uses;
    }
    case "perLevel":
      return classLevel >= rule.from ? classLevel * (rule.times ?? 1) : 0;
    case "ability":
      if (classLevel < (rule.from ?? 1)) return 0;
      return Math.max(rule.min ?? 0, modifiers[rule.ability] + (rule.plus ?? 0));
    case "proficiency":
      return proficiencyBonus;
  }
}

// Clave con la que se guarda lo gastado de un recurso: "fighter:actionSurge".
export const resourceKey = (classId: string, resourceId: string) => `${classId}:${resourceId}`;

export interface ClassFeatureGroup {
  classIndex: number;
  className: string;
  classLevel: number;
  subclass: string;
  features: ClassFeature[]; // ya obtenidos, en orden de nivel
  upcoming: ClassFeature[]; // los del siguiente nivel
  // Si la subclase es del SRD o de un paquete: sus rasgos completos (ya obtenidos y del siguiente nivel).
  subclassFeatures: SubclassFeature[];
  subclassUpcoming: SubclassFeature[];
}

// Rasgos que tiene el personaje por cada clase del catálogo (las clases escritas a mano no tienen datos).
// customSubclasses: las subclases de los paquetes del jugador.
export function classFeatureGroups(
  classes: ClassRef[],
  edition: Edition,
  customSubclasses: CustomSubclass[] = [],
): ClassFeatureGroup[] {
  return classes.flatMap((characterClass, classIndex) => {
    const progression = findProgression(characterClass.classId, edition);
    if (!progression) return [];
    const byLevel = (a: ClassFeature, b: ClassFeature) => a.level - b.level;
    const srd = findSubclass(characterClass.classId, edition, characterClass.subclass, customSubclasses);
    // Los rasgos reales de la subclase sustituyen al aviso genérico de "Rasgo de subclase" de su mismo nivel
    // (si un paquete no trae rasgo para ese nivel, el aviso se queda).
    const subclassLevels = new Set(srd?.features.map((feature) => feature.level) ?? []);
    const generic = (feature: ClassFeature) => !(feature.subclass && subclassLevels.has(feature.level));
    return [
      {
        classIndex,
        className: characterClass.name,
        classLevel: characterClass.level,
        subclass: characterClass.subclass,
        features: progression.features
          .filter((feature) => feature.level <= characterClass.level && generic(feature))
          .sort(byLevel),
        upcoming: progression.features.filter(
          (feature) => feature.level === characterClass.level + 1 && generic(feature),
        ),
        subclassFeatures: srd?.features.filter((feature) => feature.level <= characterClass.level) ?? [],
        subclassUpcoming: srd?.features.filter((feature) => feature.level === characterClass.level + 1) ?? [],
      },
    ];
  });
}

// Rasgos nuevos al subir una clase a cierto nivel (para el asistente de subida de nivel).
export function featuresAtLevel(classId: string | null, edition: Edition, level: number): ClassFeature[] {
  return findProgression(classId, edition)?.features.filter((feature) => feature.level === level) ?? [];
}

export interface ResourceStatus {
  key: string;
  definition: ResourceDefinition;
  className: string;
  classLevel: number;
  spellAbility: Ability | null;
  max: number;
  used: number;
  remaining: number;
}

export function classResources(
  character: Pick<Character, "classes" | "edition" | "resourcesUsed">,
  modifiers: Record<Ability, number>,
  proficiencyBonus = 0,
): ResourceStatus[] {
  const resourcesUsed = character.resourcesUsed ?? {};
  // Los recursos de las subclases con efectos (asistente o paquetes), después de los de su clase.
  const fromSubclasses = effectResources(activeEffects(character, getCustomSubclasses())).flatMap(
    ({ key, classIndex, definition }) => {
      const characterClass = character.classes[classIndex];
      const max = resourceMax(definition.uses, characterClass.level, modifiers, proficiencyBonus);
      if (max <= 0) return [];
      const used = Math.min(max, resourcesUsed[key] ?? 0);
      return [
        {
          key,
          definition,
          className: characterClass.name,
          classLevel: characterClass.level,
          spellAbility: characterClass.spellAbility,
          max,
          used,
          remaining: max - used,
        },
      ];
    },
  );
  return [...classResourcesOnly(character, modifiers, resourcesUsed), ...fromSubclasses];
}

function classResourcesOnly(
  character: Pick<Character, "classes" | "edition">,
  modifiers: Record<Ability, number>,
  resourcesUsed: Record<string, number>,
): ResourceStatus[] {
  return character.classes.flatMap((characterClass) => {
    const progression = findProgression(characterClass.classId, character.edition);
    if (!progression || !characterClass.classId) return [];
    const classId = characterClass.classId;
    return progression.resources.flatMap((definition) => {
      const max = resourceMax(definition.uses, characterClass.level, modifiers);
      if (max <= 0) return [];
      const key = resourceKey(classId, definition.id);
      const used = Math.min(max, resourcesUsed[key] ?? 0);
      return [
        {
          key,
          definition,
          className: characterClass.name,
          classLevel: characterClass.level,
          spellAbility: characterClass.spellAbility,
          max,
          used,
          remaining: max - used,
        },
      ];
    });
  });
}

// Gasta (+1) o recupera (-1) usos, sin salirse de 0…max.
export function changeResourceUse(
  resourcesUsed: Record<string, number>,
  status: Pick<ResourceStatus, "key" | "max" | "used">,
  delta: number,
): Record<string, number> {
  const used = Math.min(status.max, Math.max(0, status.used + delta));
  return { ...resourcesUsed, [status.key]: used };
}

// Descanso largo: todos los recursos vuelven.
export function longRestResources(): Record<string, number> {
  return {};
}

// Descanso corto: vuelven los de "short" (y los de "long" con shortFrom alcanzado); los de "shortOne" recuperan uno.
export function shortRestResources(
  character: Pick<Character, "classes" | "edition" | "resourcesUsed">,
): Record<string, number> {
  const next = { ...(character.resourcesUsed ?? {}) };
  for (const characterClass of character.classes) {
    const progression = findProgression(characterClass.classId, character.edition);
    if (!progression || !characterClass.classId) continue;
    for (const definition of progression.resources) {
      const key = resourceKey(characterClass.classId, definition.id);
      const used = next[key] ?? 0;
      if (used === 0) continue;
      const fullOnShort =
        definition.recharge === "short" ||
        (definition.shortFrom !== undefined && characterClass.level >= definition.shortFrom);
      if (fullOnShort) next[key] = 0;
      else if (definition.recharge === "shortOne") next[key] = used - 1;
    }
  }
  for (const { key, definition } of effectResources(activeEffects(character, getCustomSubclasses()))) {
    if ((next[key] ?? 0) > 0 && definition.recharge === "short") next[key] = 0;
  }
  return next;
}

export interface ResourceActionPlan {
  formula: string | null; // dados que se tiran al usarlo (ya con el bonificador)
  die: string | null; // dado que se entrega sin tirarlo (Inspiración bárdica)
  save: { ability: Ability; dc: number } | null;
}

// Qué hace un botón de recurso a cierto nivel. null = la opción todavía no está disponible.
export function planResourceAction(
  action: ResourceAction,
  status: Pick<ResourceStatus, "classLevel" | "spellAbility">,
  modifiers: Record<Ability, number>,
  proficiencyBonus: number,
): ResourceActionPlan | null {
  if (status.classLevel < (action.minLevel ?? 1)) return null;

  let dice: string | null = null;
  for (const [level, value] of action.dice ?? []) if (status.classLevel >= level) dice = value;

  const abilityFor = (choice: "spellAbility" | Ability) => (choice === "spellAbility" ? status.spellAbility : choice);
  let bonus = 0;
  if (action.bonus === "classLevel") bonus = status.classLevel;
  else if (action.bonus) {
    const ability = abilityFor(action.bonus);
    bonus = ability ? modifiers[ability] : 0;
  }

  let save: ResourceActionPlan["save"] = null;
  if (action.save) {
    const ability = abilityFor(action.save.dc);
    save = { ability: action.save.ability, dc: 8 + proficiencyBonus + (ability ? modifiers[ability] : 0) };
  }

  const isDie = action.kind === "die";
  return {
    formula: dice && !isDie ? withBonus(dice, bonus) : null,
    die: dice && isDie ? dice.replace(/^1d/, "d") : null,
    save,
  };
}
