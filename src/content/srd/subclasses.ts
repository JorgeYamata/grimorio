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

// "Juramento de Devoción" → "juramento de devocion"
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

// La subclase del SRD que corresponde a lo que escribió el jugador, o null si es otra (de un libro).
export function findSrdSubclass(classId: string | null, edition: Edition, subclass: string): SrdSubclass | null {
  if (!classId) return null;
  const typed = normalize(subclass);
  if (!typed) return null;
  const entry = SRD_SUBCLASSES.find((item) => item.classId === classId && item.edition === edition);
  if (!entry) return null;
  const names = [entry.name, ...entry.aliases].map(normalize);
  const matches = names.some((name) => typed === name || typed.includes(name));
  return matches ? entry : null;
}

// El nombre de la subclase del SRD de una clase (para sugerirla al elegir subclase).
export function srdSubclassName(classId: string | null, edition: Edition): string | null {
  return SRD_SUBCLASSES.find((item) => item.classId === classId && item.edition === edition)?.name ?? null;
}
