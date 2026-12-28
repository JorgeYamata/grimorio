import { getCustomSubclasses } from "../../content/customContent";
import type { Character } from "../../models/character";
import { describeAdvice, rollAdvice, type RollAdvice, type RollTest } from "../../rules/core/advantage";
import { activeEffects } from "../../rules/core/sheetEffects";
import type { RollMode } from "../../rules/dice";

// La ventaja o desventaja que corresponde (rasgos, condiciones, armadura, agotamiento).
export function adviceFor(character: Character, test: RollTest): RollAdvice {
  return rollAdvice(character, test, activeEffects(character, getCustomSubclasses()));
}

// El modo con que se tira: si el jugador eligió uno a mano en la bandeja de dados, manda ese.
export function chosenMode(trayMode: RollMode, advice: RollAdvice | null): RollMode {
  return trayMode !== "normal" ? trayMode : (advice?.mode ?? "normal");
}

// "Sigilo · desventaja (Cota de malla)"
export function labelWithAdvice(label: string, advice: RollAdvice | null): string {
  if (!advice) return label;
  const extra = [describeAdvice(advice), advice.autoFail ?? ""].filter(Boolean).join(" · ");
  return extra ? `${label} · ${extra}` : label;
}
