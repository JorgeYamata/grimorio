import type { Character, Edition } from "../../models/character";
import { classLevel } from "./classCombat";

// Metamagia del hechicero (SRD 5.1 y 5.2.1). La Fuente de magia está en slotRecovery.ts.

export type MetamagicId =
  | "careful"
  | "distant"
  | "empowered"
  | "extended"
  | "heightened"
  | "quickened"
  | "seeking"
  | "subtle"
  | "transmuted"
  | "twinned";

export interface MetamagicOption {
  id: MetamagicId;
  name: string;
  cost: number | "spellLevel"; // "spellLevel": tantos puntos como el nivel del conjuro (mínimo 1)
  text: string;
}

// Las opciones del SRD de cada edición, con su costo.
export function metamagicOptions(edition: Edition): MetamagicOption[] {
  const v2024 = edition === "2024";
  const list: MetamagicOption[] = [
    { id: "careful", name: "Conjuro cuidadoso", cost: 1, text: "Aliados elegidos superan la salvación del conjuro." },
    { id: "distant", name: "Conjuro distante", cost: 1, text: "Duplica el alcance (o toque pasa a 30 pies)." },
    {
      id: "empowered",
      name: "Conjuro potenciado",
      cost: 1,
      text: "Vuelves a tirar hasta tu CAR (mínimo 1) dados de daño y usas los nuevos.",
    },
    { id: "extended", name: "Conjuro extendido", cost: 1, text: "Duplica la duración (máximo 24 horas)." },
    {
      id: "heightened",
      name: "Conjuro intensificado",
      cost: v2024 ? 2 : 3,
      text: "Un objetivo tiene desventaja en su salvación contra el conjuro.",
    },
    {
      id: "quickened",
      name: "Conjuro acelerado",
      cost: 2,
      text: "Un conjuro de 1 acción se lanza como acción adicional.",
    },
    {
      id: "subtle",
      name: "Conjuro sutil",
      cost: 1,
      text: "Sin componentes verbales, somáticos ni materiales sin costo.",
    },
    {
      id: "twinned",
      name: "Conjuro gemelo",
      cost: v2024 ? 1 : "spellLevel",
      text: v2024
        ? "Al subir de nivel un conjuro de un objetivo, afecta a uno más."
        : "Un conjuro de un solo objetivo afecta a un segundo objetivo.",
    },
  ];
  if (v2024) {
    list.push(
      {
        id: "seeking",
        name: "Conjuro buscador",
        cost: 1,
        text: "Si fallas la tirada de ataque del conjuro, la repites.",
      },
      {
        id: "transmuted",
        name: "Conjuro transmutado",
        cost: 1,
        text: "Cambia el tipo de daño entre ácido, frío, fuego, relámpago, veneno y trueno.",
      },
    );
  }
  return list.sort((a, b) => a.name.localeCompare(b.name, "es"));
}

// Cuántas opciones de Metamagia conoce: 2014 → 2 (nivel 3), 3 (10), 4 (17); 2024 → 2 (2), 4 (10), 6 (17).
export function metamagicCount(character: Pick<Character, "classes" | "edition">): number {
  const level = classLevel(character, "sorcerer");
  if (character.edition === "2024") return level >= 17 ? 6 : level >= 10 ? 4 : level >= 2 ? 2 : 0;
  return level >= 17 ? 4 : level >= 10 ? 3 : level >= 3 ? 2 : 0;
}

export function metamagicCost(option: MetamagicOption, spellLevel: number): number {
  return option.cost === "spellLevel" ? Math.max(1, spellLevel) : option.cost;
}

// Las metamagias elegidas se guardan en classChoices["sorcerer:metamagic"] separadas por comas.
export const METAMAGIC_KEY = "sorcerer:metamagic";
export const chosenMetamagic = (choices: Record<string, string> = {}): MetamagicId[] =>
  (choices[METAMAGIC_KEY] ?? "").split(",").filter(Boolean) as MetamagicId[];
