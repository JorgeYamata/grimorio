import { useOutletContext } from "react-router";
import { totalLevel, type Ability, type Character } from "../../../models/character";
import { abilityModifier } from "../../../rules/core/abilities";
import { proficiencyBonus } from "../../../rules/core/proficiency";
import { abilityLabels } from "../../labels";

const abilityOrder: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

function formatModifier(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

export default function SummaryTab() {
  const character = useOutletContext<Character>();

  return (
    <div className="summary">
      <div className="stat-row">
        <div className="stat-box">
          <span className="stat-label">Competencia</span>
          <span className="stat-value">{formatModifier(proficiencyBonus(totalLevel(character)))}</span>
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