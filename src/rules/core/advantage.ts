import type { Ability, Character, SkillId } from "../../models/character";
import type { SubclassEffect } from "../../models/subclass";
import type { RollMode } from "../dice";
import { conditionNames } from "./conditionNames";
import { hasSrdSubclass } from "./classCombat";
import type { ActiveEffect } from "./sheetEffects";

// Qué se está tirando: así se sabe qué ventajas y desventajas aplican.
export type RollTest =
  | { kind: "check"; ability: Ability; skill?: SkillId }
  | { kind: "save"; ability: Ability }
  | { kind: "attack"; ability?: Ability; reckless?: boolean }
  | { kind: "initiative" };

export interface RollAdvice {
  mode: RollMode; // con ventaja y desventaja a la vez, se anulan: normal
  advantage: string[]; // por qué ("Sentido del peligro", "Invisible"…)
  disadvantage: string[];
  penalty: number; // agotamiento 2024: −2 por nivel a toda prueba de d20
  autoFail: string | null; // "Paralizado: falla las salvaciones de FUE y DES"
}

type AdviceSource = Pick<Character, "classes" | "edition" | "combat" | "inventory">;

// Atleta excepcional del Campeón 2024 (guerrero 3): ventaja en iniciativa y en Atletismo.
function championAdvice(character: AdviceSource, test: RollTest, add: (why: string, mode: "advantage") => void) {
  if (character.edition !== "2024" || !hasSrdSubclass(character, "fighter")) return;
  const fighter = character.classes.find((characterClass) => characterClass.classId === "fighter");
  if (!fighter || fighter.level < 3) return;
  if (test.kind === "initiative" || (test.kind === "check" && test.skill === "athletics"))
    add("Atleta excepcional", "advantage");
}

// Barbaro: Sentido del peligro (nivel 2) e Instinto salvaje (nivel 7), en las dos ediciones.
function classAdvice(character: AdviceSource, test: RollTest, add: (why: string, mode: "advantage") => void) {
  const barbarian = character.classes.find((characterClass) => characterClass.classId === "barbarian");
  if (!barbarian) return;
  const incapacitated = character.combat.conditions.includes("incapacitated");
  if (barbarian.level >= 2 && test.kind === "save" && test.ability === "dex" && !incapacitated)
    add("Sentido del peligro", "advantage");
  if (barbarian.level >= 7 && test.kind === "initiative") add("Instinto salvaje", "advantage");
  // Furia: ventaja en pruebas y salvaciones de Fuerza mientras dura.
  if (character.combat.raging && (test.kind === "check" || test.kind === "save") && test.ability === "str")
    add("Furia", "advantage");
  // Ataque temerario: ventaja en los ataques con Fuerza de este turno (lo activa el jugador).
  if (barbarian.level >= 2 && test.kind === "attack" && test.reckless && test.ability === "str")
    add("Ataque temerario", "advantage");
}

function conditionAdvice(
  character: AdviceSource,
  test: RollTest,
  add: (why: string, mode: "advantage" | "disadvantage") => void,
): string | null {
  const has = (id: string) => character.combat.conditions.includes(id);
  const name = (id: string) => (conditionNames as Record<string, string>)[id] ?? id;
  if (test.kind === "attack") {
    for (const id of ["blinded", "poisoned", "prone", "restrained", "frightened"])
      if (has(id)) add(name(id), "disadvantage");
    if (has("invisible")) add(name("invisible"), "advantage");
  }
  if (test.kind === "check") {
    for (const id of ["poisoned", "frightened"]) if (has(id)) add(name(id), "disadvantage");
  }
  if (test.kind === "save" && test.ability === "dex" && has("restrained")) add(name("restrained"), "disadvantage");
  if (test.kind === "initiative" && character.edition === "2024" && has("invisible"))
    add(name("invisible"), "advantage");

  // Agotamiento 2014 (en 2024 es un penalizador, ver abajo).
  const exhaustion = character.combat.exhaustion;
  if (character.edition === "2014" && exhaustion > 0) {
    if (exhaustion >= 1 && (test.kind === "check" || test.kind === "initiative"))
      add(`Agotamiento ${exhaustion}`, "disadvantage");
    if (exhaustion >= 3 && (test.kind === "attack" || test.kind === "save"))
      add(`Agotamiento ${exhaustion}`, "disadvantage");
  }

  if (test.kind === "save" && (test.ability === "str" || test.ability === "dex")) {
    const failing = ["paralyzed", "stunned", "unconscious", "petrified"].find(has);
    if (failing) return `${name(failing)}: falla automáticamente las salvaciones de Fuerza y Destreza`;
  }
  return null;
}

// Ventaja o desventaja que da un rasgo con efecto (subclases del asistente o de paquetes).
function effectMatches(effect: Extract<SubclassEffect, { kind: "advantage" }>, test: RollTest): boolean {
  if (effect.on !== test.kind) return false;
  if (test.kind === "initiative" || test.kind === "attack") return true;
  if (effect.ability && effect.ability !== test.ability) return false;
  if (effect.skill && (test.kind !== "check" || effect.skill !== test.skill)) return false;
  return true;
}

export function rollAdvice(character: AdviceSource, test: RollTest, effects: ActiveEffect[] = []): RollAdvice {
  const advantage: string[] = [];
  const disadvantage: string[] = [];
  const add = (why: string, mode: "advantage" | "disadvantage") => {
    const list = mode === "advantage" ? advantage : disadvantage;
    if (!list.includes(why)) list.push(why);
  };

  classAdvice(character, test, add);
  championAdvice(character, test, add);
  const autoFail = conditionAdvice(character, test, add);

  // Armadura que estorba al moverse en silencio.
  if (test.kind === "check" && test.skill === "stealth") {
    const noisy = character.inventory.find((item) => item.equipped && item.armor?.stealthDisadvantage);
    if (noisy) add(noisy.name, "disadvantage");
  }

  for (const { effect, source } of effects) {
    if (effect.kind === "advantage" && effectMatches(effect, test)) add(source, effect.mode);
  }

  const penalty = character.edition === "2024" ? -2 * character.combat.exhaustion : 0;
  const mode: RollMode =
    advantage.length > 0 && disadvantage.length === 0
      ? "advantage"
      : disadvantage.length > 0 && advantage.length === 0
        ? "disadvantage"
        : "normal";
  return { mode, advantage, disadvantage, penalty, autoFail };
}

// "ventaja (Sentido del peligro)" / "desventaja (Envenenado)" / "ventaja y desventaja se anulan"
export function describeAdvice(advice: RollAdvice): string {
  const parts: string[] = [];
  if (advice.mode === "advantage") parts.push(`ventaja (${advice.advantage.join(", ")})`);
  else if (advice.mode === "disadvantage") parts.push(`desventaja (${advice.disadvantage.join(", ")})`);
  else if (advice.advantage.length > 0)
    parts.push(`ventaja (${advice.advantage.join(", ")}) y desventaja (${advice.disadvantage.join(", ")}) se anulan`);
  if (advice.penalty !== 0) parts.push(`agotamiento ${advice.penalty}`);
  return parts.join(" · ");
}
