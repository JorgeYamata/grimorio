import { useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import type { Character } from "../../../models/character";
import { nextSkillLevel, setSkillLevel, toggleSaveProficiency } from "../../../models/proficiencies";
import { computeStats } from "../../../rules/characterStats";
import { scoreSource } from "../../../rules/core/itemEffects";
import { ABILITIES } from "../../../rules/core/skills";
import AbilityBonusesPanel from "../../components/AbilityBonusesPanel";
import RollButton from "../../dice/RollButton";
import EditableField from "../../components/EditableField";
import { abilityLabels, formatModifier, proficiencyLevelLabels, skillLabels } from "../../labels";

export default function AttributesTab() {
  const character = useOutletContext<Character>();
  const stats = computeStats(character);

  const saveProficiencies = (proficiencies: Character["proficiencies"]) =>
    updateCharacter(character.id, { proficiencies });

  const sortedSkills = [...stats.skills].sort((a, b) => skillLabels[a.skill].localeCompare(skillLabels[b.skill], "es"));

  return (
    <div className="form">
      <p className="hint">
        Las puntuaciones se guardan al salir de cada campo. Las competencias se guardan al tocarlas.
      </p>

      <div className="edit-grid">
        {ABILITIES.map((ability) => {
          const fromItem = scoreSource(character, ability); // p. ej. Cinturón de fuerza de gigante
          const bonusTotal = stats.abilityScores[ability] - character.abilityScores[ability];
          return (
            <div key={ability} className="score-field">
              <EditableField
                label={`${abilityLabels[ability].long} (base)`}
                kind="number"
                min={1}
                max={30}
                value={character.abilityScores[ability]}
                onSave={(v) =>
                  updateCharacter(character.id, {
                    abilityScores: { ...character.abilityScores, [ability]: Number(v) },
                  })
                }
              />
              <small className="muted">
                Final {stats.abilityScores[ability]} ({formatModifier(stats.modifiers[ability])})
                {fromItem ? ` · por ${fromItem}` : bonusTotal !== 0 && ` · aumentos ${formatModifier(bonusTotal)}`}
              </small>
            </div>
          );
        })}
      </div>

      <div className="columns">
        <section className="panel">
          <h2>Tiradas de salvación</h2>
          <ul className="prof-list">
            {stats.saves.map((save) => (
              <li key={save.ability}>
                <button
                  type="button"
                  className={`prof-toggle level-${save.proficient ? "proficient" : "none"}`}
                  aria-pressed={save.proficient}
                  title={save.proficient ? "Con competencia" : "Sin competencia"}
                  onClick={() => void saveProficiencies(toggleSaveProficiency(character.proficiencies, save.ability))}
                >
                  {save.proficient ? "●" : "○"}
                </button>
                <span className="prof-name">
                  {abilityLabels[save.ability].long}
                  {save.fromFeature && <small className="muted"> · por un rasgo</small>}
                </span>
                <RollButton
                  className="prof-bonus"
                  label={`Salvación de ${abilityLabels[save.ability].long}`}
                  bonus={save.bonus}
                  character={character}
                  test={{ kind: "save", ability: save.ability }}
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>Habilidades</h2>
          <ul className="prof-list">
            {sortedSkills.map((skill) => (
              <li key={skill.skill}>
                <button
                  type="button"
                  className={`prof-toggle level-${skill.level}`}
                  title={`${proficiencyLevelLabels[skill.level].name}. Toca para cambiar.`}
                  onClick={() =>
                    void saveProficiencies(
                      setSkillLevel(character.proficiencies, skill.skill, nextSkillLevel(skill.ownLevel)),
                    )
                  }
                >
                  {proficiencyLevelLabels[skill.level].symbol}
                </button>
                <span className="prof-name">
                  {skillLabels[skill.skill]} <small className="muted">({abilityLabels[skill.ability].short})</small>
                  {skill.level !== skill.ownLevel && <small className="muted"> · por un rasgo</small>}
                </span>
                <RollButton
                  className="prof-bonus"
                  label={skillLabels[skill.skill]}
                  bonus={skill.bonus}
                  character={character}
                  test={{ kind: "check", ability: skill.ability, skill: skill.skill }}
                />
              </li>
            ))}
          </ul>
          <p className="hint">○ sin competencia · ● competencia · ◆ pericia · ◐ media competencia</p>
        </section>
      </div>

      {stats.extraProficiencies.length > 0 && (
        <section className="panel">
          <h2>Competencias de tus rasgos</h2>
          <ul className="plain-list">
            {stats.extraProficiencies.map((entry, index) => (
              <li key={index}>
                {entry.text} <small className="muted">· {entry.source}</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AbilityBonusesPanel character={character} />
    </div>
  );
}
