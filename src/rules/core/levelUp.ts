import { findClass } from "../../content/characterOptions";
import type { ClassDefinition } from "../../content/srd/classes";
import type { FeatDefinition } from "../../content/srd/feats";
import type { Ability, Character, CharacterClass, Edition } from "../../models/character";
import { featFromDefinition } from "../../models/traits";

export type LevelUpTarget = { kind: "existing"; classIndex: number } | { kind: "new"; classId: string };

export interface LevelUpChoice {
  target: LevelUpTarget;
  hpGain: number; // PG que se suman (ya incluye CON; usa hitPointGain)
  abilityIncreases: { ability: Ability; value: number }[];
  feat: FeatDefinition | null;
  subclass: string | null; // si en este nivel se elige subclase
}

// Lo que trae el nuevo nivel de una clase.
export interface LevelUpFeatures {
  abilityImprovement: boolean; // Mejora de característica (o dote)
  epicBoon: boolean; // 2024, nivel 19: don épico
  subclass: boolean; // se elige subclase en este nivel
}

// Niveles de Mejora de característica que comparten casi todas las clases.
export const STANDARD_ASI_LEVELS = [4, 8, 12, 16, 19];

export function levelUpFeatures(
  definition: ClassDefinition | undefined,
  newClassLevel: number,
  edition: Edition,
): LevelUpFeatures {
  // Una clase personalizada (sin catálogo) usa los niveles de mejora de la mayoría de clases.
  const asiLevels = definition?.asiLevels ?? STANDARD_ASI_LEVELS;
  const isImprovementLevel = asiLevels.includes(newClassLevel);
  const epicBoon = edition === "2024" && newClassLevel === 19 && isImprovementLevel;
  return {
    abilityImprovement: isImprovementLevel && !epicBoon,
    epicBoon,
    subclass: definition !== undefined && newClassLevel === definition.subclassLevel,
  };
}

// PG ganados al subir de nivel: dado (o promedio) + CON, como mínimo 1.
export function hitPointGain(roll: number, conModifier: number): number {
  return Math.max(1, roll + conModifier);
}

// Revisa una Mejora de característica: +2 a una, o +1 a dos distintas, sin pasar del máximo (20).
export function validateAbilityImprovement(
  increases: { ability: Ability; value: number }[],
  scores: Record<Ability, number>,
  cap = 20,
): string | null {
  const total = increases.reduce((sum, entry) => sum + entry.value, 0);
  if (total !== 2) return "Reparte exactamente 2 puntos: +2 a una característica o +1 a dos.";

  const abilities = increases.map((entry) => entry.ability);
  if (increases.length === 2 && abilities[0] === abilities[1]) {
    return "Si repartes +1 y +1, deben ser características distintas.";
  }

  for (const entry of increases) {
    if (scores[entry.ability] + entry.value > cap) return `Ninguna característica puede pasar de ${cap}.`;
  }
  return null;
}

// Aplica la subida de nivel y devuelve los campos del personaje que cambian.
export function applyLevelUp(
  character: Character,
  choice: LevelUpChoice,
  newId: () => string = () => crypto.randomUUID(),
): Pick<Character, "classes" | "combat" | "abilityBonuses" | "feats"> {
  let classes: CharacterClass[];
  let classIndex: number;

  if (choice.target.kind === "existing") {
    classIndex = choice.target.classIndex;
    if (!character.classes[classIndex]) throw new Error("Esa clase no existe en el personaje.");
    classes = character.classes.map((characterClass, index) =>
      index === classIndex
        ? {
            ...characterClass,
            level: characterClass.level + 1,
            subclass: choice.subclass ?? characterClass.subclass,
          }
        : characterClass,
    );
  } else {
    const definition = findClass(character.edition, choice.target.classId);
    if (!definition) throw new Error("No se encontró esa clase en el catálogo.");
    if (character.classes.some((characterClass) => characterClass.classId === definition.id)) {
      throw new Error(`Ya tienes niveles de ${definition.name}; súbela como clase existente.`);
    }
    classIndex = character.classes.length;
    classes = [
      ...character.classes,
      {
        name: definition.name,
        subclass: choice.subclass ?? "",
        level: 1,
        casterType: definition.casterType,
        spellAbility: definition.spellAbility,
        classId: definition.id,
        hitDie: definition.hitDie,
      },
    ];
  }

  const updated = classes[classIndex];
  const source = `Nivel ${updated.level} (${updated.name})`;
  const hpGain = Math.max(1, choice.hpGain);

  return {
    classes,
    combat: {
      ...character.combat,
      hpMax: character.combat.hpMax + hpGain,
      hpCurrent: character.combat.hpCurrent + hpGain,
    },
    abilityBonuses: [
      ...character.abilityBonuses,
      ...choice.abilityIncreases.map((entry) => ({ id: newId(), ability: entry.ability, value: entry.value, source })),
    ],
    feats: choice.feat ? [...character.feats, featFromDefinition(choice.feat, source, newId())] : character.feats,
  };
}
