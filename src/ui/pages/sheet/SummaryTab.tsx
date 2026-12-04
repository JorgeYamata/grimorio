import { Link, useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import type { Character } from "../../../models/character";
import { computeStats } from "../../../rules/characterStats";
import { gainInspiration, spendInspiration } from "../../../rules/core/inspiration";
import { ABILITIES } from "../../../rules/core/skills";
import RollButton from "../../dice/RollButton";
import { abilityLabels, formatModifier } from "../../labels";

// Con un máximo pequeño se muestran estrellas (★ = disponible, ☆ = vacía); con uno grande, el número.
function inspirationDisplay(current: number, max: number): string {
  if (max > 5) return `${current} / ${max}`;
  return "★".repeat(current) + "☆".repeat(Math.max(0, max - current));
}

export default function SummaryTab() {
  const character = useOutletContext<Character>();
  const stats = computeStats(character);
  const { inspiration } = character;
  const maxInspiration = character.houseRules.maxInspiration;

  const saveInspiration = (value: number) => void updateCharacter(character.id, { inspiration: value });

  return (
    <div className="summary">
      {stats.experience.canLevelUp && (
        <p className="level-up-banner">
          ¡Ya puedes subir a nivel {stats.experience.levelFromXp}! <Link to="../progreso">Ir a Progreso</Link>
        </p>
      )}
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
          <span className="stat-label">Inspiración</span>
          <span className="stat-value inspiration-value">{inspirationDisplay(inspiration, maxInspiration)}</span>
          <div className="inspiration-buttons">
            <button
              type="button"
              className="button small"
              aria-label="Gastar inspiración"
              disabled={inspiration === 0}
              onClick={() => saveInspiration(spendInspiration(inspiration))}
            >
              −
            </button>
            <button
              type="button"
              className="button small"
              aria-label="Ganar inspiración"
              disabled={inspiration >= maxInspiration}
              onClick={() => saveInspiration(gainInspiration(inspiration, maxInspiration))}
            >
              +
            </button>
          </div>
        </div>
        <div className="stat-box">
          <span className="stat-label">Competencia</span>
          <span className="stat-value">{formatModifier(stats.proficiencyBonus)}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Iniciativa</span>
          <span className="stat-value">{formatModifier(stats.initiative)}</span>
          <RollButton label="Iniciativa" bonus={stats.initiative} character={character} />
        </div>
        <div className="stat-box">
          <span className="stat-label">Percepción pasiva</span>
          <span className="stat-value">{stats.passivePerception}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Velocidad</span>
          <span className="stat-value">{stats.speed}</span>
          <span className="muted">pies</span>
        </div>
      </div>

      <div className="ability-grid">
        {ABILITIES.map((ability) => (
          <div key={ability} className="ability-box" title={abilityLabels[ability].long}>
            <span className="ability-name">{abilityLabels[ability].short}</span>
            <span className="ability-mod">{formatModifier(stats.modifiers[ability])}</span>
            <span className="ability-score">{stats.abilityScores[ability]}</span>
            <RollButton
              label={`Prueba de ${abilityLabels[ability].long}`}
              bonus={stats.modifiers[ability]}
              character={character}
            />
          </div>
        ))}
      </div>
    </div>
  );
}