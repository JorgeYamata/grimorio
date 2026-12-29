import type { Edition } from "../models/character";
import { normalizeText } from "./spellFilters";
import { BACKGROUNDS, type BackgroundDefinition } from "./srd/backgrounds";
import { CLASSES, type ClassDefinition } from "./srd/classes";
import { FEATS, type FeatDefinition } from "./srd/feats";
import { SPECIES, type SpeciesDefinition } from "./srd/species";
import { getCustomFeats } from "./customContent";
import type { CustomFeat } from "../models/customFeat";

// Consultas al contenido de reglas incluido en la app. Todo se filtra por edición
// para que un personaje de 2024 nunca vea opciones de 2014, y al revés.

export function classesFor(edition: Edition): ClassDefinition[] {
  return CLASSES.filter((definition) => definition.edition === edition);
}

export function findClass(edition: Edition, classId: string | null | undefined): ClassDefinition | undefined {
  if (!classId) return undefined;
  return CLASSES.find((definition) => definition.edition === edition && definition.id === classId);
}

export function speciesFor(edition: Edition): SpeciesDefinition[] {
  return SPECIES.filter((definition) => definition.edition === edition);
}

export function findSpecies(id: string | null | undefined): SpeciesDefinition | undefined {
  return id ? SPECIES.find((definition) => definition.id === id) : undefined;
}

export function backgroundsFor(edition: Edition): BackgroundDefinition[] {
  return BACKGROUNDS.filter((definition) => definition.edition === edition);
}

export function findBackground(id: string | null | undefined): BackgroundDefinition | undefined {
  return id ? BACKGROUNDS.find((definition) => definition.id === id) : undefined;
}

// Una dote de paquete con la misma forma que las del SRD (su texto es la descripción del paquete).
export function packFeatDefinition(feat: CustomFeat): FeatDefinition {
  return {
    id: feat.id,
    edition: feat.edition,
    source: feat.source,
    name: feat.name,
    category: feat.category,
    description: feat.prerequisite ? `Requisito: ${feat.prerequisite}` : "",
    text: feat.description,
    effects: feat.effects,
    sheetEffects: feat.sheetEffects,
    prerequisite: feat.prerequisite,
  };
}

// Las del SRD y las de tus paquetes (y los de tu mesa) de esa edición.
export function featsFor(edition: Edition): FeatDefinition[] {
  const custom = getCustomFeats()
    .filter((feat) => feat.edition === edition)
    .map(packFeatDefinition);
  return [...FEATS.filter((definition) => definition.edition === edition), ...custom];
}

export function findFeat(id: string | null | undefined): FeatDefinition | undefined {
  if (!id) return undefined;
  const srd = FEATS.find((definition) => definition.id === id);
  if (srd) return srd;
  const custom = getCustomFeats().find((feat) => feat.id === id);
  return custom ? packFeatDefinition(custom) : undefined;
}

// Reconoce el nombre de una clase escrito a mano ("Clérigo", "clériga", "Bruja"…).
// Se usa para enlazar al catálogo los personajes creados antes de que existiera.
const CLASS_NAME_PREFIXES: [string, string][] = [
  ["barbar", "barbarian"],
  ["bard", "bard"],
  ["cleri", "cleric"],
  ["druid", "druid"],
  ["guerrer", "fighter"],
  ["monj", "monk"],
  ["paladin", "paladin"],
  ["explorad", "ranger"],
  ["picar", "rogue"],
  ["hechicer", "sorcerer"],
  ["bruj", "warlock"],
  ["mag", "wizard"],
];

export function matchClassId(name: string): string | null {
  const normalized = normalizeText(name);
  const match = CLASS_NAME_PREFIXES.find(([prefix]) => normalized.startsWith(prefix));
  return match ? match[1] : null;
}
