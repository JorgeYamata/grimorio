import { useOutletContext } from "react-router";
import type { Character } from "../../../models/character";
import { computeStats } from "../../../rules/characterStats";
import { ABILITIES } from "../../../rules/core/skills";
import { abilityLabels, formatModifier } from "../../labels";

export default function SummaryTab() {
  const character = useOutletContext<Character>();
  const stats = computeStats(character);

  return (
    <div className="summary">
      <div className="stat-row">
        <div className="stat-box">
          <span className="stat-label">Clase de armadura</span>
          <span className="stat-value">{stats.armorClass.value}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">PG</span>
          <span className="stat-value">{character.combat.hpCurrent}</span>
          <span className="muted">
            de {character.combat.hpMax}
            {character.combat.hpTemp > 0 && ` · +${character.combat.hpTemp} temp.`}
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Competencia</span>
          <span className="stat-value">{formatModifier(stats.proficiencyBonus)}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Iniciativa</span>
          <span className="stat-value">{formatModifier(stats.initiative)}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Percepción pasiva</span>
          <span className="stat-value">{stats.passivePerception}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Velocidad</span>
          <span className="stat-value">{character.combat.speed}</span>
          <span className="muted">pies</span>
        </div>
      </div>

      <div className="ability-grid">
        {ABILITIES.map((ability) => (
          <div key={ability} className="ability-box" title={abilityLabels[ability].long}>
            <span className="ability-name">{abilityLabels[ability].short}</span>
            <span className="ability-mod">{formatModifier(stats.modifiers[ability])}</span>
            <span className="ability-score">{character.abilityScores[ability]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}