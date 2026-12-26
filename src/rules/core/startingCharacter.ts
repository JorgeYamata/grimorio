import { findFeat } from "../../content/characterOptions";
import type { BackgroundDefinition } from "../../content/srd/backgrounds";
import type { ClassDefinition } from "../../content/srd/classes";
import type { SpeciesDefinition } from "../../content/srd/species";
import { defaultCombat, type Character } from "../../models/character";
import { featFromDefinition } from "../../models/traits";
import { abilityModifier } from "./abilities";
import type { AbilityScores } from "./abilityGeneration";

export interface StartingChoices {
  className: string; // nombre escrito a mano si no se eligió del catálogo
  classDefinition?: ClassDefinition;
  speciesName: string;
  species?: SpeciesDefinition;
  backgroundName: string;
  background?: BackgroundDefinition;
  abilityScores?: AbilityScores; // puntuaciones base elegidas al crear (si no, todas en 10)
}

export type StartingData = Pick<
  Character,
  | "classes"
  | "abilityScores"
  | "species"
  | "speciesId"
  | "background"
  | "backgroundId"
  | "proficiencies"
  | "combat"
  | "abilityBonuses"
  | "feats"
  | "hpConModApplied"
>;

// Prepara los datos de nivel 1 de un personaje nuevo a partir de lo elegido en el catálogo:
// salvaciones y dado de golpe de la clase, velocidad y aumentos de la raza (2014),
// habilidades y dote de origen del trasfondo (2024). Los PG iniciales son el dado máximo + CON.
export function startingData(choices: StartingChoices, newId: () => string = () => crypto.randomUUID()): StartingData {
  const { classDefinition, species, background } = choices;

  const abilityBonuses = (species?.abilityBonuses ?? []).map((bonus) => ({
    id: newId(),
    ability: bonus.ability,
    value: bonus.value,
    source: `Raza: ${species?.name}`,
  }));

  // Puntuaciones base elegidas (o 10 en todas); la CON final incluye los aumentos de la raza.
  const abilityScores: AbilityScores = choices.abilityScores ?? {
    str: 10,
    dex: 10,
    con: 10,
    int: 10,
    wis: 10,
    cha: 10,
  };
  const conBonus = abilityBonuses
    .filter((bonus) => bonus.ability === "con")
    .reduce((sum, bonus) => sum + bonus.value, 0);
  const hitDie = classDefinition?.hitDie ?? 8;
  const conModifier = abilityModifier(abilityScores.con + conBonus);
  const hpMax = Math.max(1, hitDie + conModifier);

  const originFeat = findFeat(background?.originFeatId);

  return {
    abilityScores,
    classes: [
      {
        name: classDefinition?.name ?? choices.className,
        subclass: "",
        level: 1,
        casterType: classDefinition?.casterType ?? "none",
        spellAbility: classDefinition?.spellAbility ?? null,
        classId: classDefinition?.id ?? null,
        hitDie,
      },
    ],
    species: species?.name ?? choices.speciesName,
    speciesId: species?.id ?? null,
    background: background?.name ?? choices.backgroundName,
    backgroundId: background?.id ?? null,
    proficiencies: {
      saves: classDefinition ? [...classDefinition.savingThrows] : [],
      skills: (background?.skills ?? []).map((id) => ({ id, level: "proficient" as const })),
    },
    combat: { ...defaultCombat(), hpMax, hpCurrent: hpMax, speed: species?.speed ?? 30 },
    hpConModApplied: conModifier, // si luego se reparte CON del trasfondo, los PG se ajustan solos
    abilityBonuses,
    feats: originFeat && background ? [featFromDefinition(originFeat, `Trasfondo: ${background.name}`, newId())] : [],
  };
}
