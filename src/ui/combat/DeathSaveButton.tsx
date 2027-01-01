import { useState } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import { updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import { deathState, rollDeathSave, type DeathSaveOutcome } from "../../rules/core/hitPoints";
import { roll } from "../dice/diceStore";
import { D4Icon } from "../dice/D4Icon";
import { useOnlineStatus } from "../pwa/connection";

const outcomeText: Record<DeathSaveOutcome, string> = {
  revive: "¡20 natural! Recuperas 1 PG y despiertas.",
  success: "Éxito.",
  failure: "Fallo.",
  doubleFailure: "1 natural: cuenta como dos fallos.",
};

// Tirar la salvación contra la muerte: d20 sin modificadores, compartido en la mesa, y se anota solo.
export default function DeathSaveButton({
  character,
  onRolled,
}: {
  character: Character;
  onRolled?: () => void; // p. ej. para no volver a pedirla en el mismo turno
}) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const state = deathState(character.combat);

  if (state !== "dying") {
    if (!result) return null;
    return <p className="death-result">{result}</p>;
  }

  async function handleRoll() {
    setBusy(true);
    setResult("");
    try {
      const shown = await roll({ formula: "1d20", label: "Salvación contra la muerte", character, online });
      if (!shown) return;
      const natural = shown.result.natural ?? shown.result.total;
      const next = rollDeathSave(character.combat, shown.result.total, natural);
      await updateCharacter(character.id, { combat: next.combat });
      const after = deathState(next.combat);
      setResult(
        `${shown.result.total}: ${outcomeText[next.outcome]}${
          after === "stable"
            ? " Tres éxitos: quedas estable."
            : after === "dead"
              ? " Tres fallos: tu personaje muere."
              : ""
        }`,
      );
      onRolled?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="death-roll">
      <button type="button" className="button button-primary" disabled={busy} onClick={() => void handleRoll()}>
        <D4Icon size="1.05em" className="roll-icon" /> Tirar salvación contra la muerte
      </button>
      {result && <p className="death-result">{result}</p>}
    </div>
  );
}
