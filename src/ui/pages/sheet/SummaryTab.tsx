import { useOutletContext } from "react-router";
import { abilityLabels, type Ability, type MockCharacter } from "../../../data/mockCharacters";
import { abilityModifier } from "../../../rules/core/abilities";
import { proficiencyBonus } from "../../../rules/core/proficiency";

const abilityOrder: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

function formatModifier(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

export default function SummaryTab() {
  const character = useOutletContext<MockCharacter>();

  return (
    <div className="summary">
      <div className="stat-row">
        <div className="stat-box">
          <span className="stat-label">Competencia</span>
          <span className="stat-value">{formatModifier(proficiencyBonus(character.level))}</span>
        </div>
      </div>

      <div className="ability-grid">
        {abilityOrder.map((ability) => {
          const score = character.abilityScores[ability];
          return (
            <div key={ability} className="ability-box" title={abilityLabels[ability].long}>
              <span className="ability-name">{abilityLabels[ability].short}</span>
              <span className="ability-mod">{formatModifier(abilityModifier(score))}</span>
              <span className="ability-score">{score}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}