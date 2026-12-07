import { useState } from "react";
import { useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import { levelModeSchema, type Character, type LevelMode } from "../../../models/character";
import { computeStats } from "../../../rules/characterStats";
import { XP_THRESHOLDS } from "../../../rules/core/experience";
import { DIE_KEYS } from "../../../rules/core/hitDice";
import EditableField from "../../components/EditableField";
import LevelUpWizard from "../../components/LevelUpWizard";
import { levelModeLabels } from "../../labels";

const formatXp = (value: number) => value.toLocaleString("es-MX");

export default function ProgressTab() {
  const character = useOutletContext<Character>();
  const stats = computeStats(character);
  const { experience } = stats;
  const [gain, setGain] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);

  // XP mínima para el nivel actual; si tienes menos, el nivel se subió a mano o la XP no se ha anotado.
  const minimumXp = XP_THRESHOLDS[Math.min(stats.level, 20) - 1];
  // Si un DM controla el personaje, manda la forma de subir de nivel de su mesa.
  const levelMode: LevelMode = character.dmTable ? (character.dmTable.levelMode ?? "xp") : character.levelMode;
  const levelUpsAvailable = character.levelUpsAvailable ?? 0;
  // Por hitos en una mesa: solo se sube cuando el DM otorga la subida.
  const blockedByMilestone =
    character.dmTable !== null && levelMode === "milestone" && levelUpsAvailable === 0 && stats.level < 20;
  const xpBehind = levelMode === "xp" && character.xp < minimumXp && character.dmTable === null;

  // En modo experiencia solo se sube de nivel cuando la XP alcanza.
  const nextLevelXp = stats.level < 20 ? XP_THRESHOLDS[stats.level] : null;
  const missingXp = nextLevelXp === null ? 0 : Math.max(0, nextLevelXp - character.xp);
  const blockedByXp = levelMode === "xp" && stats.level < 20 && experience.levelFromXp <= stats.level;

  const gainValue = Number(gain);
  const validGain = gain.trim() !== "" && Number.isInteger(gainValue) && gainValue > 0;

  function addXp() {
    if (!validGain) return;
    void updateCharacter(character.id, { xp: character.xp + gainValue });
    setGain("");
  }

  return (
    <div className="progress">
      <section className="panel">
        <div className="section-header">
          <h2>Nivel {stats.level}</h2>
          <span className="muted">
            {character.classes.map((characterClass) => `${characterClass.name} ${characterClass.level}`).join(" / ")}
          </span>
        </div>

        <label className="field">
          <span>Forma de subir de nivel</span>
          <select
            value={levelMode}
            disabled={character.dmTable !== null}
            onChange={(e) => void updateCharacter(character.id, { levelMode: e.target.value as LevelMode })}
          >
            {levelModeSchema.options.map((mode) => (
              <option key={mode} value={mode}>
                {levelModeLabels[mode]}
              </option>
            ))}
          </select>
        </label>

        {xpBehind && (
          <div className="level-up-banner">
            <p>
              Tienes {formatXp(character.xp)} XP, pero nivel {stats.level} empieza en {formatXp(minimumXp)} XP.
            </p>
            <div className="hp-actions">
              <button
                type="button"
                className="button"
                onClick={() => void updateCharacter(character.id, { xp: minimumXp })}
              >
                Poner {formatXp(minimumXp)} XP
              </button>
              <button
                type="button"
                className="button"
                onClick={() => void updateCharacter(character.id, { levelMode: "milestone" })}
              >
                Mejor uso hitos
              </button>
            </div>
          </div>
        )}

        {character.dmTable && (
          <p className="hint">
            {levelMode === "milestone"
              ? `Mientras juegues en la mesa ${character.dmTable.name}, subes de nivel por hitos: tu DM decide cuándo.`
              : `Mientras juegues en la mesa ${character.dmTable.name}, subes de nivel con la XP que te da tu DM.`}
          </p>
        )}
        {character.dmTable && levelMode === "milestone" && levelUpsAvailable > 0 && (
          <p className="level-up-banner">
            ¡Tu DM te dio {levelUpsAvailable === 1 ? "una subida de nivel" : `${levelUpsAvailable} subidas de nivel`}!
            Usa "Subir de nivel".
          </p>
        )}

        {levelMode === "xp" && !xpBehind && (
          <>
            <div className="xp-bar" aria-label="Progreso de experiencia">
              <div className="xp-bar-fill" style={{ width: `${Math.round(experience.progress * 100)}%` }} />
            </div>
            <p className="hint">
              {formatXp(character.xp)} XP
              {experience.nextThreshold !== null
                ? ` · nivel ${experience.levelFromXp + 1} a los ${formatXp(experience.nextThreshold)} XP (faltan ${formatXp(experience.xpToNext ?? 0)})`
                : " · nivel máximo por experiencia"}
            </p>

            {character.dmTable ? (
              <p className="dm-lock">
                🔒 La experiencia la controla el DM de la mesa <strong>{character.dmTable.name}</strong>. Cuando te dé
                XP, se sumará sola.
              </p>
            ) : (
              <>
                <div className="hp-actions">
                  <input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    placeholder="XP ganada en la sesión"
                    aria-label="XP ganada"
                    value={gain}
                    onChange={(e) => setGain(e.target.value)}
                  />
                  <button type="button" className="button button-primary" disabled={!validGain} onClick={addXp}>
                    Sumar XP
                  </button>
                </div>

                <EditableField
                  label="Experiencia total"
                  kind="number"
                  min={0}
                  value={character.xp}
                  onSave={(v) => updateCharacter(character.id, { xp: Number(v) })}
                />
              </>
            )}
          </>
        )}

        {experience.canLevelUp && (
          <p className="level-up-banner">
            ¡Tu experiencia ya alcanza para nivel {experience.levelFromXp}! Usa "Subir de nivel".
          </p>
        )}
      </section>

      <section className="panel">
        <div className="section-header">
          <h2>Subir de nivel</h2>
          {!wizardOpen && (
            <button
              type="button"
              className="button button-primary"
              disabled={stats.level >= 20 || blockedByXp || blockedByMilestone}
              onClick={() => setWizardOpen(true)}
            >
              Subir de nivel
            </button>
          )}
        </div>
        {stats.level >= 20 && (
          <p className="hint">Nivel 20 es el máximo de las reglas. Si tu mesa usa más, ajústalo en Datos.</p>
        )}
        {blockedByXp && !wizardOpen && (
          <p className="hint">
            Para subir a nivel {stats.level + 1} necesitas {formatXp(nextLevelXp ?? 0)} XP (te faltan{" "}
            {formatXp(missingXp)}).{" "}
            {character.dmTable
              ? "Tu DM te la dará en la mesa."
              : 'Si tu mesa sube por hitos, cambia arriba "Forma de subir de nivel".'}
          </p>
        )}
        {blockedByMilestone && !wizardOpen && (
          <p className="hint">
            🔒 Tu mesa sube por hitos: cuando tu DM te dé "Subir de nivel", este botón se activará.
          </p>
        )}
        {wizardOpen && <LevelUpWizard character={character} stats={stats} onDone={() => setWizardOpen(false)} />}
      </section>

      <section className="panel">
        <h2>Dados de golpe</h2>
        {DIE_KEYS.filter((key) => stats.hitDice.totals[key] > 0).map((key) => (
          <p key={key}>
            <strong>{key}</strong>: {stats.hitDice.remaining[key]} de {stats.hitDice.totals[key]} disponibles
          </p>
        ))}
        <p className="hint">
          Se gastan en el descanso corto desde la pestaña Combate. El descanso largo los recupera: la mitad en 2014,
          todos en 2024.
        </p>
      </section>
    </div>
  );
}
