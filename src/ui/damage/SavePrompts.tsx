import { useState } from "react";
import { damagePhrase } from "../../models/saves";
import type { RollMode } from "../../rules/dice";
import { describeAdvice } from "../../rules/core/advantage";
import { adviceFor } from "../dice/advice";
import { abilityLabels, conditionLabels } from "../labels";
import { rollSavePrompt, useSavePrompts } from "./saveFeed";

// "¡Tira salvación de Destreza! CD 21": aparece encima de todo cuando el DM la pide,
// o "¡Mantén la concentración!" cuando el personaje recibe daño mientras se concentra.
export default function SavePrompts() {
  const prompts = useSavePrompts();
  const [picked, setPicked] = useState<RollMode | null>(null); // null = lo que sugiere la hoja
  if (prompts.length === 0) return null;
  const prompt = prompts[0];
  const { character, bonus } = prompt;
  // Ventaja o desventaja que corresponde por rasgos y condiciones (p. ej. Sentido del peligro en DES).
  const advice = adviceFor(character, { kind: "save", ability: prompt.kind === "dm" ? prompt.save.ability : "con" });
  const mode = picked ?? advice.mode;
  const why = describeAdvice(advice);

  return (
    <div className="save-prompt-backdrop">
      <div
        className={prompt.kind === "concentration" ? "save-prompt concentration" : "save-prompt"}
        role="alertdialog"
        aria-labelledby="save-prompt-title"
      >
        {prompt.kind === "dm" ? (
          <>
            <p className="save-prompt-source">
              {prompt.save.source}
              {prompt.save.label ? ` · ${prompt.save.label}` : ""}
            </p>
            <h2 id="save-prompt-title">¡Tira salvación de {abilityLabels[prompt.save.ability].long}!</h2>
            <p className="save-prompt-dc">CD {prompt.save.dc}</p>
            {prompt.save.amount && (
              <p>
                {prompt.save.amount} de {damagePhrase(prompt.save.damage_type)}
                {prompt.save.half_on_save ? "; si la superas, la mitad." : "; si la superas, nada."}
              </p>
            )}
            {prompt.save.condition && (
              <p>
                Si fallas, quedas{" "}
                <strong>
                  {(
                    conditionLabels[prompt.save.condition as keyof typeof conditionLabels] ?? prompt.save.condition
                  ).toLowerCase()}
                </strong>
                .
              </p>
            )}
          </>
        ) : (
          <>
            <p className="save-prompt-source">Recibiste {prompt.damage} de daño</p>
            <h2 id="save-prompt-title">¡Mantén la concentración!</h2>
            <p className="save-prompt-dc">CD {prompt.dc}</p>
            <p>
              Salvación de Constitución. Si fallas, pierdes <strong>{prompt.spellName}</strong>.
            </p>
          </>
        )}
        <div className="mode-switch save-prompt-mode" role="group" aria-label="Ventaja o desventaja">
          {(
            [
              ["normal", "Normal"],
              ["advantage", "Ventaja"],
              ["disadvantage", "Desventaja"],
            ] as [RollMode, string][]
          ).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={mode === value} onClick={() => setPicked(value)}>
              {label}
            </button>
          ))}
        </div>
        {why && <p className="hint">La hoja marcó {why}.</p>}
        {advice.autoFail && <p className="hint">{advice.autoFail}.</p>}
        <button
          type="button"
          className="button button-primary save-prompt-roll"
          onClick={() => {
            void rollSavePrompt(prompt.id, mode);
            setPicked(null);
          }}
        >
          Tirar salvación ({bonus >= 0 ? `+${bonus}` : bonus}) con {character.name}
        </button>
        {prompts.length > 1 && <p className="hint">Después hay {prompts.length - 1} más.</p>}
      </div>
    </div>
  );
}
