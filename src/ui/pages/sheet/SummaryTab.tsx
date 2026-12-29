import { Link, useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import type { Character } from "../../../models/character";
import { computeStats } from "../../../rules/characterStats";
import { gainInspiration, spendInspiration } from "../../../rules/core/inspiration";
import BardicInspirationControl from "../../components/BardicInspirationControl";
import { ABILITIES } from "../../../rules/core/skills";
import RollButton from "../../dice/RollButton";
import { abilityLabels, formatModifier } from "../../labels";
import { formatSpeed, useDistanceUnits } from "../../units";

// Con un máximo pequeño se muestran estrellas (★ = disponible, ☆ = vacía); con uno grande, el número.
function inspirationDisplay(current: number, max: number): string {
  if (max > 5) return `${current} / ${max}`;
  return "★".repeat(current) + "☆".repeat(Math.max(0, max - current));
}

export default function SummaryTab() {
  const character = useOutletContext<Character>();
  const units = useDistanceUnits();
  const stats = computeStats(character);
  const { inspiration } = character;
  const maxInspiration = character.houseRules.maxInspiration;
  const { hpCurrent, hpMax, hpTemp } = character.combat;
  const hpPercent = hpMax > 0 ? Math.max(0, Math.min(100, (hpCurrent / hpMax) * 100)) : 0;

  const saveInspiration = (value: number) => void updateCharacter(character.id, { inspiration: value });

  return (
    <div className="summary">
      {stats.experience.canLevelUp && (
        <p className="level-up-banner">
          ¡Ya puedes subir a nivel {stats.experience.levelFromXp}! <Link to="../progreso">Ir a Progreso</Link>
        </p>
      )}

      {/* Lo que más se mira en combate: CA, iniciativa y PG. */}
      <div className="vitals">
        <div className="vital vital-ac" title="Clase de armadura">
          <span className="vital-label">CA</span>
          <span className="vital-shield">
            <span>{stats.armorClass.value}</span>
          </span>
        </div>
        <div className="vital vital-initiative">
          <span className="vital-label">Iniciativa</span>
          <RollButton
            label="Iniciativa"
            bonus={stats.initiative}
            character={character}
            test={{ kind: "initiative" }}
            className="vital-diamond"
          >
            <span>{formatModifier(stats.initiative)}</span>
          </RollButton>
        </div>
        <Link to="../combate" className="vital vital-hp" title="Ir a Combate para curar o recibir daño">
          <span className="vital-label">Puntos de golpe</span>
          <span className="vital-hp-value">
            {hpCurrent} <span className="vital-hp-max">/ {hpMax}</span>
          </span>
          <span className="hp-bar" aria-hidden="true">
            <span style={{ width: `${hpPercent}%` }} />
          </span>
          <span className="vital-hp-note">{hpTemp > 0 ? `+${hpTemp} temporales` : "PG actuales"}</span>
        </Link>
      </div>

      <div className="ability-grid">
        {ABILITIES.map((ability) => (
          <div key={ability} className="ability-box" title={abilityLabels[ability].long}>
            <span className="ability-name">{abilityLabels[ability].short}</span>
            <span className="ability-score">{stats.abilityScores[ability]}</span>
            <RollButton
              label={`Prueba de ${abilityLabels[ability].long}`}
              bonus={stats.modifiers[ability]}
              character={character}
              test={{ kind: "check", ability }}
              className="ability-mod"
            >
              {formatModifier(stats.modifiers[ability])}
            </RollButton>
          </div>
        ))}
      </div>
      <p className="hint ability-hint">Toca el modificador de una característica para tirar la prueba.</p>

      <ul className="panel stat-list">
        <li>
          <span>Competencia</span>
          <strong>{formatModifier(stats.proficiencyBonus)}</strong>
        </li>
        <li>
          <span>Inspiración</span>
          <span className="stat-list-control">
            <button
              type="button"
              className="button small"
              aria-label="Gastar inspiración"
              disabled={inspiration === 0}
              onClick={() => saveInspiration(spendInspiration(inspiration))}
            >
              −
            </button>
            <strong className="inspiration-value">{inspirationDisplay(inspiration, maxInspiration)}</strong>
            <button
              type="button"
              className="button small"
              aria-label="Ganar inspiración"
              disabled={inspiration >= maxInspiration}
              onClick={() => saveInspiration(gainInspiration(inspiration, maxInspiration))}
            >
              +
            </button>
          </span>
        </li>
        <li>
          <span>Inspiración bárdica</span>
          <BardicInspirationControl character={character} />
        </li>
        <li>
          <span>Percepción pasiva</span>
          <strong>{stats.passivePerception}</strong>
        </li>
        <li>
          <span>Velocidad</span>
          <strong>{formatSpeed(stats.speed, units)}</strong>
        </li>
        <li>
          <Link to="../atributos">Salvaciones y habilidades</Link>
          <span className="muted">›</span>
        </li>
      </ul>
    </div>
  );
}
