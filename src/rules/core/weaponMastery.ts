import type { Character, DamageType, Weapon, WeaponMastery } from "../../models/character";
import { findWeaponByName } from "../../content/srd/weapons";

// Maestría con armas (reglas 2024, SRD 5.2.1): cuántas armas puede dominar el personaje
// y qué hace la propiedad de cada arma, con sus números ya calculados.

export const masteryNames: Record<WeaponMastery, string> = {
  cleave: "Hender",
  graze: "Rozar",
  nick: "Mella",
  push: "Empujar",
  sap: "Debilitar",
  slow: "Ralentizar",
  topple: "Derribar",
  vex: "Hostigar",
};

const levelOf = (character: Pick<Character, "classes">, classId: string) =>
  character.classes.find((characterClass) => characterClass.classId === classId)?.level ?? 0;

// Armas que puede dominar: bárbaro 2/3/4 (niveles 1/4/10), guerrero 3/4/5/6 (1/4/10/16),
// paladín, explorador y pícaro 2. Con multiclase se usa la cantidad mayor.
export function masteryCount(character: Pick<Character, "classes" | "edition">): number {
  if (character.edition !== "2024") return 0;
  const barbarian = levelOf(character, "barbarian");
  const fighter = levelOf(character, "fighter");
  const counts = [
    barbarian >= 10 ? 4 : barbarian >= 4 ? 3 : barbarian >= 1 ? 2 : 0,
    fighter >= 16 ? 6 : fighter >= 10 ? 5 : fighter >= 4 ? 4 : fighter >= 1 ? 3 : 0,
    ...["paladin", "ranger", "rogue"].map((classId) => (levelOf(character, classId) >= 1 ? 2 : 0)),
  ];
  return Math.max(...counts);
}

// Propiedad de maestría del arma: la guardada o, si es un arma vieja, la del catálogo por su nombre.
export function weaponMasteryOf(
  edition: Character["edition"],
  item: { name: string; weapon: Pick<Weapon, "mastery"> },
): WeaponMastery | null {
  if (edition !== "2024") return null;
  return item.weapon.mastery ?? findWeaponByName(edition, item.name)?.mastery ?? null;
}

// Cuántas armas distintas (por nombre) tiene marcadas como dominadas.
export function chosenMasteries(inventory: Character["inventory"]): string[] {
  const names = inventory.filter((item) => item.weapon?.masteryChosen).map((item) => item.name.trim().toLowerCase());
  return [...new Set(names)];
}

export interface MasteryDetail {
  name: string;
  text: string; // qué hace, con los números de este ataque
  roll: { label: string; formula: string } | null; // tirada que se puede hacer (Hender)
  flat: number | null; // daño fijo (Rozar)
}

// Qué hace la maestría con los números del ataque: modificador de característica, competencia y dados del arma.
export function masteryDetail(
  mastery: WeaponMastery,
  attack: { abilityMod: number; proficiencyBonus: number; dice: string; damageType: DamageType; abilityShort: string },
): MasteryDetail {
  const name = masteryNames[mastery];
  const negative = attack.abilityMod < 0 ? `${attack.abilityMod}` : "";
  switch (mastery) {
    case "cleave":
      return {
        name,
        text: "al impactar, otro ataque contra una criatura a 5 pies del objetivo (una vez por turno); su daño no suma tu modificador",
        roll: { label: "Hender", formula: `${attack.dice}${negative}` },
        flat: null,
      };
    case "graze": {
      const flat = Math.max(0, attack.abilityMod);
      return { name, text: `si fallas, el objetivo recibe ${flat} de daño igualmente`, roll: null, flat };
    }
    case "nick":
      return {
        name,
        text: "el ataque extra de la propiedad Ligera va dentro de la acción de Atacar (una vez por turno)",
        roll: null,
        flat: null,
      };
    case "push":
      return { name, text: "al impactar, empujas 10 pies al objetivo (Grande o menor)", roll: null, flat: null };
    case "sap":
      return {
        name,
        text: "al impactar, el objetivo tiene desventaja en su siguiente tirada de ataque",
        roll: null,
        flat: null,
      };
    case "slow":
      return {
        name,
        text: "al impactar y hacer daño, su velocidad baja 10 pies hasta tu siguiente turno",
        roll: null,
        flat: null,
      };
    case "topple": {
      const dc = 8 + attack.abilityMod + attack.proficiencyBonus;
      return {
        name,
        text: `al impactar, salvación de Constitución CD ${dc} (8 + ${attack.abilityShort} + competencia) o queda derribado`,
        roll: null,
        flat: null,
      };
    }
    case "vex":
      return {
        name,
        text: "al impactar y hacer daño, tienes ventaja en tu siguiente ataque contra él antes de que acabe tu siguiente turno",
        roll: null,
        flat: null,
      };
  }
}
