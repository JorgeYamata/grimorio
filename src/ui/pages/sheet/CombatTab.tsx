import { useState } from "react";
import { useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import type { Character } from "../../../models/character";
import { CONDITIONS, toggleCondition } from "../../../rules/core/conditions";
import { exhaustionEffects } from "../../../rules/core/exhaustion";
import { applyDamage, applyHealing, setHpMax } from "../../../rules/core/hitPoints";
import { longRestChanges, shortRestChanges } from "../../../rules/core/rest";
import EditableField from "../../components/EditableField";
import { conditionLabels } from "../../labels";

type Combat = Character["combat"];
type DeathSaveKind = "successes" | "failures";

export default function CombatTab() {
  const character = useOutletContext<Character>();
  const { combat } = character;
  const [amount, setAmount] = useState("");

  const parsedAmount = Number(amount);
  const validAmount = amount.trim() !== "" && Number.isInteger(parsedAmount) && parsedAmount > 0;

  const saveCombat = (next: Combat) => updateCharacter(character.id, { combat: next });

  function handleAmount(apply: (current: Combat, value: number) => Combat) {
    if (!validAmount) return;
    void saveCombat(apply(combat, parsedAmount));
    setAmount("");
  }

  // Tocar una casilla marca hasta ella; tocar la última marcada la desmarca.
  function setDeathSave(kind: DeathSaveKind, index: number) {
    const current = combat.deathSaves[kind];
    const value = current === index + 1 ? index : index + 1;
    void saveCombat({ ...combat, deathSaves: { ...combat.deathSaves, [kind]: value } });
  }

  function handleLongRest() {
    const confirmed = window.confirm(
      "¿Descanso largo? Recuperas todos los PG y espacios de conjuro, se quitan los temporales, termina la concentración y baja un nivel de agotamiento.",
    );
    if (confirmed) void updateCharacter(character.id, longRestChanges(character));
  }

  function handleShortRest() {
    if (window.confirm("¿Descanso corto? Recuperas los espacios de pacto.")) {
      void updateCharacter(character.id, shortRestChanges(character));
    }
  }

  const hpPercent = Math.round((combat.hpCurrent / combat.hpMax) * 100);
  const effects = exhaustionEffects(character.edition, combat.exhaustion);

  return (
    <div className="combat">
      <section className="panel hp-panel">
        <h2>Puntos de golpe</h2>

        <div className="hp-display">
          <span className="hp-current">{combat.hpCurrent}</span>
          <span className="hp-max">/ {combat.hpMax}</span>
          {combat.hpTemp > 0 && <span className="hp-temp">+{combat.hpTemp} temp.</span>}
        </div>

        <div className="hp-bar">
          <div className="hp-bar-fill" style={{ width: `${hpPercent}%` }} />
        </div>

        <div className="hp-actions">
          <input
            type="number"
            min={1}
            inputMode="numeric"
            placeholder="Cantidad"
            aria-label="Cantidad de daño o curación"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
          <button
            type="button"
            className="button button-danger"
            disabled={!validAmount}
            onClick={() => handleAmount(applyDamage)}
          >
            Daño
          </button>
          <button type="button" className="button" disabled={!validAmount} onClick={() => handleAmount(applyHealing)}>
            Curar
          </button>
        </div>

        <div className="edit-grid">
          <EditableField
            label="PG máximos"
            kind="number"
            min={1}
            value={combat.hpMax}
            onSave={(v) => saveCombat(setHpMax(combat, Number(v)))}
          />
          <EditableField
            label="PG temporales"
            kind="number"
            min={0}
            value={combat.hpTemp}
            onSave={(v) => saveCombat({ ...combat, hpTemp: Number(v) })}
          />
          <EditableField
            label="Velocidad (pies)"
            kind="number"
            min={0}
            value={combat.speed}
            onSave={(v) => saveCombat({ ...combat, speed: Number(v) })}
          />
        </div>

        <div className="rest-buttons">
          <button type="button" className="button" onClick={handleShortRest}>
            Descanso corto
          </button>
          <button type="button" className="button" onClick={handleLongRest}>
            Descanso largo
          </button>
        </div>
      </section>

      <section className={`panel ${combat.hpCurrent === 0 ? "panel-alert" : ""}`}>
        <h2>Salvaciones contra muerte</h2>
        {(["successes", "failures"] as const).map((kind) => (
          <div key={kind} className="death-row">
            <span>{kind === "successes" ? "Éxitos" : "Fallos"}</span>
            <div className="death-boxes">
              {[0, 1, 2].map((index) => (
                <button
                  key={index}
                  type="button"
                  className={`death-box ${kind} ${index < combat.deathSaves[kind] ? "filled" : ""}`}
                  aria-label={`${kind === "successes" ? "Éxito" : "Fallo"} ${index + 1}`}
                  onClick={() => setDeathSave(kind, index)}
                />
              ))}
            </div>
          </div>
        ))}
        {combat.deathSaves.successes === 3 && <p className="hint">Estabilizado.</p>}
        {combat.deathSaves.failures === 3 && <p className="field-error">El personaje ha muerto.</p>}
      </section>

      <section className="panel">
        <h2>Condiciones</h2>
        <div className="chip-list">
          {CONDITIONS.map((id) => {
            const active = combat.conditions.includes(id);
            return (
              <button
                key={id}
                type="button"
                className={`chip ${active ? "active" : ""}`}
                aria-pressed={active}
                onClick={() => void saveCombat({ ...combat, conditions: toggleCondition(combat.conditions, id) })}
              >
                {conditionLabels[id]}
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <h2>Agotamiento</h2>
        <div className="stepper">
          <button
            type="button"
            className="button"
            disabled={combat.exhaustion === 0}
            onClick={() => void saveCombat({ ...combat, exhaustion: combat.exhaustion - 1 })}
          >
            −
          </button>
          <span className="stepper-value">{combat.exhaustion}</span>
          <button
            type="button"
            className="button"
            disabled={combat.exhaustion === 6}
            onClick={() => void saveCombat({ ...combat, exhaustion: combat.exhaustion + 1 })}
          >
            +
          </button>
        </div>
        {effects.length > 0 ? (
          <ul className="effects">
            {effects.map((effect) => (
              <li key={effect}>{effect}</li>
            ))}
          </ul>
        ) : (
          <p className="hint">Sin agotamiento.</p>
        )}
        <p className="hint">Efectos según las reglas {character.edition}.</p>
      </section>
    </div>
  );
}