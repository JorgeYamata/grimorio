import type { ReactNode } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import type { Character } from "../../models/character";
import type { RollTest } from "../../rules/core/advantage";
import { d20Formula } from "../../rules/dice";
import { adviceFor, chosenMode, labelWithAdvice } from "./advice";
import { formatModifier } from "../labels";
import { D4Icon } from "./D4Icon";
import { useOnlineStatus } from "../pwa/connection";
import { roll, useDice } from "./diceStore";
import { noteAttackRoll, targetSuffix } from "../combat/attackTarget";

interface RollButtonProps {
  label: string; // "Percepción", "Salvación de Fuerza"…
  bonus: number;
  character: Character;
  test?: RollTest; // qué se tira: con esto la hoja decide sola si va con ventaja o desventaja
  className?: string;
  caption?: string; // texto antes del bonificador: "Ataque +5"
  critOn?: number; // crítico ampliado (Campeón): 19 o 18
  children?: ReactNode; // contenido propio del botón (por defecto: dado +X)
}

// Botón de la hoja: tira 1d20 + bonificador. Si el personaje está en una mesa, la tirada se comparte.
export default function RollButton({
  label,
  bonus,
  character,
  test,
  className = "",
  caption,
  critOn,
  children,
}: RollButtonProps) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const dice = useDice();
  const advice = test ? adviceFor(character, test) : null;
  const total = bonus + (advice?.penalty ?? 0);
  const mode = chosenMode(dice.mode, advice);
  const why = advice ? labelWithAdvice("", advice).replace(/^ · /, "") : "";

  return (
    <button
      type="button"
      className={`roll-button ${className}${advice && advice.mode !== "normal" ? ` roll-${advice.mode}` : ""}`}
      title={`Tirar ${label}: ${d20Formula(total)}${why ? ` · ${why}` : ""}`}
      aria-label={`Tirar ${label} (${formatModifier(total)})${why ? `, ${why}` : ""}`}
      onClick={() => {
        const attack = test?.kind === "attack";
        void roll({
          formula: d20Formula(total),
          // En un ataque, a quién va dirigido ("→ Goblin 2"): así lo ve el DM.
          label: labelWithAdvice(label, advice) + (attack ? targetSuffix(character.id) : ""),
          character,
          online,
          mode,
          critOn,
        }).then((result) => {
          if (attack && result) noteAttackRoll(character.id, result);
        });
      }}
    >
      {children ?? (
        <>
          <D4Icon size="1.05em" className="roll-icon" /> {caption ? `${caption} ` : ""}
          {formatModifier(total)}
        </>
      )}
      {advice && advice.mode !== "normal" && (
        <span className={`adv-mark ${advice.mode}`} aria-hidden="true">
          {advice.mode === "advantage" ? "▲" : "▼"}
        </span>
      )}
      {advice?.autoFail && (
        <span className="adv-mark disadvantage" aria-hidden="true">
          ✕
        </span>
      )}
    </button>
  );
}
