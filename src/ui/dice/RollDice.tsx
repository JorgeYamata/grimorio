import { diceOf } from "../../models/combatLog";
import type { RollResult } from "../../rules/dice";

// Desglose de una tirada dado por dado: "d20 [7] [20] + 5 = 25". El dado que no cuenta (ventaja o
// desventaja) queda tachado; el máximo y el 1 se marcan.
export default function RollDice({ result }: { result: RollResult }) {
  const dice = diceOf(result);
  return (
    <div className="roll-dice" aria-label="Desglose por dado">
      {dice.map((die, index) => (
        <span
          key={index}
          className={["die-chip", die.kept ? "" : "dropped", die.kept && die.extreme ? die.extreme : ""]
            .join(" ")
            .trim()}
          title={die.kept ? `d${die.sides}` : `d${die.sides} (no cuenta)`}
        >
          {die.negative && "−"}
          <small>d{die.sides}</small> {die.value}
        </span>
      ))}
      {result.modifier !== 0 && (
        <span className="die-modifier">{result.modifier > 0 ? `+ ${result.modifier}` : `− ${-result.modifier}`}</span>
      )}
      <span className="die-total">= {result.total}</span>
    </div>
  );
}
