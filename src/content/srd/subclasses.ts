import type { Edition } from "../../models/character";
import data from "./data/subclases-srd.json";

// Subclases del SRD con sus rasgos (lo genera scripts/srd/build_subclasses.py).
// 2014: texto oficial del SRD 5.1 en español. 2024: traducción fiel del SRD 5.2.1. Licencia CC-BY-4.0.

export interface SubclassFeature {
  level: number;
  name: string;
  description: string;
}

export interface SrdSubclass {
  classId: string;
  edition: Edition;
  name: string;
  aliases: string[];
  intro: string;
  features: SubclassFeature[];
}

export const SRD_SUBCLASSES = data as SrdSubclass[];

// El nombre de la subclase del SRD de una clase (para sugerirla al elegir subclase).
export function srdSubclassName(classId: string | null, edition: Edition): string | null {
  return SRD_SUBCLASSES.find((item) => item.classId === classId && item.edition === edition)?.name ?? null;
}
