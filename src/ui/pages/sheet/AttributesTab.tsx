import { useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import type { Ability, Character } from "../../../models/character";
import { abilityModifier } from "../../../rules/core/abilities";
import EditableField from "../../components/EditableField";
import { abilityLabels, formatModifier } from "../../labels";

const abilityOrder: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

export default function AttributesTab() {
  const character = useOutletContext<Character>();

  return (
    <div className="form">
      <p className="hint">Los cambios se guardan solos al salir de cada campo.</p>

      <div className="edit-grid">
        {abilityOrder.map((ability) => {
          const score = character.abilityScores[ability];
          return (
            <EditableField
              key={ability}
              label={`${abilityLabels[ability].long} (${formatModifier(abilityModifier(score))})`}
              kind="number"
              min={1}
              max={30}
              value={score}
              onSave={(v) =>
                updateCharacter(character.id, {
                  abilityScores: { ...character.abilityScores, [ability]: Number(v) },
                })
              }
            />
          );
        })}
      </div>

      <p className="muted">Las salvaciones, habilidades y competencias llegan en la Etapa 4.</p>
    </div>
  );
}