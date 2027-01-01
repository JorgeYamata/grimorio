import { useState } from "react";
import { useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import type { Character } from "../../../models/character";
import { CONDITIONS, toggleCondition } from "../../../rules/core/conditions";
import { exhaustionEffects } from "../../../rules/core/exhaustion";
import { computeStats } from "../../../rules/characterStats";
import { applyDamage, applyHealing, deathState, setHpMax } from "../../../rules/core/hitPoints";
import { averageHitDieRoll, DIE_KEYS, spendHitDie, type DieKey } from "../../../rules/core/hitDice";
import { longRestChanges, shortRestChanges } from "../../../rules/core/rest";
import AttacksPanel from "../../components/AttacksPanel";
import { hpBonusParts } from "../../../rules/core/hitPointBonus";
import ClassResourcesPanel from "../../components/ClassResourcesPanel";
import WildShapePanel from "../../components/WildShapePanel";
import CombatSpellsPanel from "../../components/CombatSpellsPanel";
import EditableField from "../../components/EditableField";
import SheetInitiative from "../../components/SheetInitiative";
import DeathSaveButton from "../../combat/DeathSaveButton";
import { afterCondition, afterDamage } from "../../damage/concentration";
import { conditionLabels, formatModifier } from "../../labels";
import { convertDistances, feetToMeters, formatSpeed, metersToFeet, useDistanceUnits } from "../../units";

type Combat = Character["combat"];
type DeathSaveKind = "successes" | "failures";

export default function CombatTab() {
  const character = useOutletContext<Character>();
  const units = useDistanceUnits();
  const { combat } = character;
  const [amount, setAmount] = useState("");
  const stats = computeStats(character);
  const availableDice = DIE_KEYS.filter((key) => stats.hitDice.totals[key] > 0);
  const [die, setDie] = useState<DieKey>(availableDice[0] ?? "d8");
  const [dieRoll, setDieRoll] = useState("");
  const [dieError, setDieError] = useState("");

  const parsedAmount = Number(amount);
  const validAmount = amount.trim() !== "" && Number.isInteger(parsedAmount) && parsedAmount > 0;

  const saveCombat = (next: Combat) => updateCharacter(character.id, { combat: next });

  function handleAmount(apply: (current: Combat, value: number) => Combat) {
    if (!validAmount) return;
    const next = apply(combat, parsedAmount);
    void saveCombat(next).then(() => {
      // Si se concentraba, pide la salvación de Constitución (o la pierde si cayó a 0).
      if (apply === applyDamage) void afterDamage(character, parsedAmount, next.hpCurrent);
    });
    setAmount("");
  }

  // Tocar una casilla marca hasta ella; tocar la última marcada la desmarca.
  function setDeathSave(kind: DeathSaveKind, index: number) {
    const current = combat.deathSaves[kind];
    const value = current === index + 1 ? index : index + 1;
    void saveCombat({ ...combat, deathSaves: { ...combat.deathSaves, [kind]: value } });
  }

  // Gastar un dado de golpe (descanso corto): cura tirada + modificador de Constitución.
  function handleSpendDie(useAverage: boolean) {
    const size = Number(die.slice(1));
    const roll = useAverage ? averageHitDieRoll(size as 6 | 8 | 10 | 12) : Number(dieRoll);
    if (!useAverage && (!Number.isInteger(roll) || roll < 1 || roll > size)) {
      setDieError(`Escribe el resultado del ${die} (entre 1 y ${size}).`);
      return;
    }
    try {
      void saveCombat(spendHitDie(combat, die, roll, stats.modifiers.con, stats.hitDice.totals));
      setDieError("");
      setDieRoll("");
    } catch (error) {
      setDieError(error instanceof Error ? error.message : "No se pudo gastar el dado.");
    }
  }

  function handleLongRest() {
    const confirmed = window.confirm(
      "¿Descanso largo? Recuperas todos los PG, espacios de conjuro, recursos de clase y dados de golpe (la mitad en 2014), se quitan los temporales, termina la concentración y baja un nivel de agotamiento.",
    );
    if (confirmed) void updateCharacter(character.id, longRestChanges(character));
  }

  function handleShortRest() {
    if (
      window.confirm(
        "¿Descanso corto? Recuperas los espacios de pacto y los recursos de clase que vuelven con descanso corto.",
      )
    ) {
      void updateCharacter(character.id, shortRestChanges(character));
    }
  }

  const hpParts = hpBonusParts(character, stats.proficiencyBonus);
  const hpPercent = Math.round((combat.hpCurrent / combat.hpMax) * 100);
  const effects = exhaustionEffects(character.edition, combat.exhaustion);

  const deathSaves = (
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
      {deathState(combat) === "stable" && (
        <p className="hint">Estable: ya no tiras, pero sigues inconsciente a 0 PG.</p>
      )}
      {deathState(combat) === "dead" && <p className="field-error">El personaje ha muerto.</p>}
      <DeathSaveButton character={character} />
      <p className="hint">
        A 0 PG tira al empezar tu turno: 10 o más es éxito; el 1 natural son dos fallos; el 20 natural te devuelve 1 PG.
        Si te pegan a 0 PG cuenta como fallo (un crítico, dos). Las casillas también se marcan a mano.
      </p>
    </section>
  );

  return (
    <div className="combat">
      <SheetInitiative character={character} />
      {/* A 0 PG lo primero es tirar la salvación contra la muerte. */}
      {combat.hpCurrent === 0 && deathSaves}
      {/* Lo del turno arriba: ataques, recursos, hechizos. */}
      <AttacksPanel character={character} stats={stats} />
      <CombatSpellsPanel character={character} stats={stats} />
      <ClassResourcesPanel character={character} stats={stats} />
      <WildShapePanel character={character} stats={stats} />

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
            label={units === "m" ? "Velocidad base (m)" : "Velocidad base (pies)"}
            kind="number"
            min={0}
            step={units === "m" ? 0.5 : 5}
            value={units === "m" ? feetToMeters(combat.speed) : combat.speed}
            onSave={(v) => saveCombat({ ...combat, speed: units === "m" ? metersToFeet(Number(v)) : Number(v) })}
          />
        </div>
        {hpParts.length > 0 && (
          <p className="hint">
            Los PG máximos ya incluyen{" "}
            {hpParts.map((part) => `${part.source} (${formatModifier(part.amount)})`).join(", ")}; se ajustan solos al
            subir de nivel o cambiar de dote.
          </p>
        )}

        {stats.speed !== combat.speed && (
          <p className="hint">Velocidad final con dotes: {formatSpeed(stats.speed, units)}.</p>
        )}

        <div className="rest-buttons">
          <button type="button" className="button" onClick={handleShortRest}>
            Descanso corto
          </button>
          <button type="button" className="button" onClick={handleLongRest}>
            Descanso largo
          </button>
        </div>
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
                onClick={() => {
                  void saveCombat({ ...combat, conditions: toggleCondition(combat.conditions, id) });
                  if (!active) void afterCondition(character, id); // aturdido, paralizado… rompen la concentración
                }}
              >
                {conditionLabels[id]}
              </button>
            );
          })}
        </div>
      </section>

      {combat.hpCurrent > 0 && deathSaves}

      <section className="panel">
        <h2>Dados de golpe</h2>
        {availableDice.map((key) => (
          <p key={key}>
            <strong>{key}</strong>: {stats.hitDice.remaining[key]} de {stats.hitDice.totals[key]}
          </p>
        ))}
        <div className="hp-actions">
          {availableDice.length > 1 && (
            <select value={die} aria-label="Dado a gastar" onChange={(e) => setDie(e.target.value as DieKey)}>
              {availableDice.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
          )}
          <input
            type="number"
            min={1}
            inputMode="numeric"
            placeholder={`Tirada del ${die}`}
            aria-label={`Tirada del ${die}`}
            value={dieRoll}
            onChange={(e) => setDieRoll(e.target.value)}
          />
          <button type="button" className="button" onClick={() => handleSpendDie(false)}>
            Gastar
          </button>
          <button type="button" className="button" onClick={() => handleSpendDie(true)}>
            Usar promedio
          </button>
        </div>
        {dieError && <p className="field-error">{dieError}</p>}
        <p className="hint">
          Curas el resultado {formatModifier(stats.modifiers.con)} de Constitución. Se usan en el descanso corto.
        </p>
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
              <li key={effect}>{convertDistances(effect, units)}</li>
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
