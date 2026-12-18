import { useState } from "react";
import { damagePhrase } from "../../models/saves";
import type { RollMode } from "../../rules/dice";
import { abilityLabels } from "../labels";
import { rollSavePrompt, useSavePrompts } from "./saveFeed";

// "¡Tira salvación de Destreza! CD 21": aparece encima de todo cuando el DM la pide.
export default function SavePrompts() {
  const prompts = useSavePrompts();
  const [mode, setMode] = useState<RollMode>("normal");
  if (prompts.length === 0) return null;
  const { save, character, bonus } = prompts[0];
  const ability = abilityLabels[save.ability];

  return (
    <div className="save-prompt-backdrop">
      <div className="save-prompt" role="alertdialog" aria-labelledby="save-prompt-title">
        <p className="save-prompt-source">
          {save.source}
          {save.label ? ` · ${save.label}` : ""}
        </p>
        <h2 id="save-prompt-title">¡Tira salvación de {ability.long}!</h2>
        <p className="save-prompt-dc">CD {save.dc}</p>
        {save.amount && (
          <p>
            {save.amount} de {damagePhrase(save.damage_type)}
            {save.half_on_save ? "; si la superas, la mitad." : "; si la superas, nada."}
          </p>
        )}
        <div className="mode-switch save-prompt-mode" role="group" aria-label="Ventaja o desventaja">
          {(
            [
              ["normal", "Normal"],
              ["advantage", "Ventaja"],
              ["disadvantage", "Desventaja"],
            ] as [RollMode, string][]
          ).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="button button-primary save-prompt-roll"
          onClick={() => {
            void rollSavePrompt(save.id, mode);
            setMode("normal");
          }}
        >
          Tirar salvación ({bonus >= 0 ? `+${bonus}` : bonus}) con {character.name}
        </button>
        {prompts.length > 1 && <p className="hint">Después hay {prompts.length - 1} más.</p>}
      </div>
    </div>
  );
}
