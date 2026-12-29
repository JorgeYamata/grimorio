import { updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import { classChoicesFor } from "../../rules/core/casterCombat";

// Opciones de los rasgos de clase que cambian los números (invocaciones, Golpes benditos, ancestro dracónico…).
export default function ClassChoicesPanel({ character }: { character: Character }) {
  const choices = classChoicesFor(character);
  if (choices.length === 0) return null;

  const save = (key: string, value: string) => {
    const next = { ...character.classChoices };
    if (value) next[key] = value;
    else delete next[key];
    void updateCharacter(character.id, { classChoices: next });
  };

  return (
    <div className="class-choices">
      <h3>Opciones de tus rasgos</h3>
      <p className="hint">Lo que elijas aquí se suma solo a tus ataques y conjuros.</p>
      {choices.map((choice) => (
        <label key={choice.key} className="field">
          <span>{choice.title}</span>
          <select value={character.classChoices[choice.key] ?? ""} onChange={(e) => save(choice.key, e.target.value)}>
            {choice.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <small className="hint">{choice.hint}</small>
        </label>
      ))}
    </div>
  );
}
