import type { Edition } from "../models/character";
import type { CustomSubclass } from "../models/subclass";
import { SRD_SUBCLASSES, type SubclassFeature } from "./srd/subclasses";

// Las subclases que se pueden elegir para una clase: la del SRD y las de los paquetes del jugador.
export interface SubclassOption {
  key: string; // "srd:<clase>:<edición>" o el id del paquete
  classId: string;
  edition: Edition;
  name: string;
  aliases: string[];
  source: string; // "SRD" o el nombre del paquete
  intro: string;
  features: SubclassFeature[];
}

// "Juramento de Devoción" → "juramento de devocion"
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export function subclassOptions(
  classId: string | null,
  edition: Edition,
  custom: CustomSubclass[] = [],
): SubclassOption[] {
  if (!classId) return [];
  const srd = SRD_SUBCLASSES.filter((item) => item.classId === classId && item.edition === edition).map(
    (item): SubclassOption => ({ ...item, key: `srd:${item.classId}:${item.edition}`, source: "SRD" }),
  );
  const fromPacks = custom
    .filter((item) => item.classId === classId && item.edition === edition)
    .map((item): SubclassOption => ({ ...item, key: item.id }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  return [...srd, ...fromPacks];
}

// La subclase (del SRD o de un paquete) que corresponde a lo que tiene escrito el personaje, o null si es
// otra escrita a mano. Primero se busca el nombre exacto; si no, un nombre contenido en lo escrito
// ("Juramento de Devoción (Paladín)").
export function findSubclass(
  classId: string | null,
  edition: Edition,
  written: string,
  custom: CustomSubclass[] = [],
): SubclassOption | null {
  const typed = normalize(written);
  if (!typed) return null;
  const options = subclassOptions(classId, edition, custom);
  const names = (option: SubclassOption) => [option.name, ...option.aliases].map(normalize).filter(Boolean);
  return (
    options.find((option) => names(option).includes(typed)) ??
    options.find((option) => names(option).some((name) => typed.includes(name))) ??
    null
  );
}
