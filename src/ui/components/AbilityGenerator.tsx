import { useEffect, useState } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import { rollForTable } from "../../cloud/rollsApi";
import { listMyTables } from "../../cloud/tablesApi";
import type { Ability } from "../../models/character";
import type { GameTable } from "../../models/gameTable";
import { abilityModifier } from "../../rules/core/abilities";
import {
  applyAssignment,
  assignmentComplete,
  assignValue,
  canAdjustPointBuy,
  POINT_BUY_BUDGET,
  pointBuyCost,
  pointBuyStart,
  rollAbilitySet,
  scoreFromRolls,
  STANDARD_ARRAY,
  suggestAssignment,
  type AbilityRoll,
  type AbilityScores,
  type Assignment,
  type GenerationMethod,
} from "../../rules/core/abilityGeneration";
import { ABILITIES } from "../../rules/core/skills";
import { abilityLabels, formatModifier } from "../labels";
import { useOnlineStatus } from "../pwa/connection";

interface AbilityGeneratorProps {
  priority: Ability[]; // características principales de la clase (para la sugerencia)
  characterName: string;
  onChange: (scores: AbilityScores | null) => void; // null = todavía no están completas
}

const methodLabels: Record<GenerationMethod, string> = {
  roll: "Tirar dados (4d6)",
  pointBuy: "Compra de puntos",
  standard: "Conjunto estándar",
  manual: "A mano",
};

export default function AbilityGenerator({ priority, characterName, onChange }: AbilityGeneratorProps) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const [method, setMethod] = useState<GenerationMethod>("roll");
  const [rolls, setRolls] = useState<AbilityRoll[]>([]);
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [pointBuy, setPointBuy] = useState<AbilityScores>(pointBuyStart);
  const [manual, setManual] = useState<Record<Ability, string>>(
    () => Object.fromEntries(ABILITIES.map((ability) => [ability, "10"])) as Record<Ability, string>,
  );
  const [tables, setTables] = useState<GameTable[]>([]);
  const [tableId, setTableId] = useState("");
  const [rolling, setRolling] = useState(false);
  const [error, setError] = useState("");

  // Mesas donde juego: ahí se puede tirar en público para que el DM vea los dados.
  useEffect(() => {
    if (!online || !cloud.userId) return;
    let cancelled = false;
    listMyTables(cloud.userId)
      .then(({ asPlayer }) => {
        if (!cancelled) setTables(asPlayer);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [online, cloud.userId]);

  const values = method === "roll" ? rolls.map((roll) => roll.total) : method === "standard" ? STANDARD_ARRAY : [];

  // Calcula las puntuaciones finales y avisa al formulario.
  let scores: AbilityScores | null = null;
  if (method === "pointBuy") scores = pointBuy;
  if ((method === "roll" || method === "standard") && assignment && values.length === 6 && assignmentComplete(assignment)) {
    scores = applyAssignment(values, assignment);
  }
  if (method === "manual") {
    const parsed = ABILITIES.map((ability) => Number(manual[ability]));
    if (parsed.every((value) => Number.isInteger(value) && value >= 1 && value <= 30)) {
      scores = Object.fromEntries(ABILITIES.map((ability, index) => [ability, parsed[index]])) as AbilityScores;
    }
  }
  const scoresKey = scores ? ABILITIES.map((ability) => scores![ability]).join(",") : "";
  useEffect(() => {
    onChange(scoresKey ? (Object.fromEntries(scoresKey.split(",").map((value, index) => [ABILITIES[index], Number(value)])) as AbilityScores) : null);
  }, [scoresKey, onChange]);

  function chooseMethod(next: GenerationMethod) {
    setMethod(next);
    setError("");
    setAssignment(next === "standard" ? suggestAssignment(STANDARD_ARRAY, priority) : null);
    if (next !== "roll") setRolls([]);
  }

  async function handleRoll() {
    setError("");
    if (rolls.length > 0 && !window.confirm("¿Tirar de nuevo? Se pierden los resultados actuales.")) return;
    if (!tableId) {
      const set = rollAbilitySet();
      setRolls(set);
      setAssignment(suggestAssignment(set.map((roll) => roll.total), priority));
      return;
    }
    // En una mesa: el servidor tira los 4d6 seis veces y todos lo ven.
    const table = tables.find((entry) => entry.id === tableId)!;
    setRolling(true);
    try {
      const set: AbilityRoll[] = [];
      for (let i = 1; i <= 6; i++) {
        const saved = await rollForTable({
          tableId: table.id,
          formula: "4d6",
          mode: "normal",
          label: `Características ${i}/6 (se quita el menor)`,
          characterName: characterName.trim() || "Personaje nuevo",
          secret: false,
        });
        set.push(scoreFromRolls(saved.result.terms[0].rolls));
      }
      setRolls(set);
      setAssignment(suggestAssignment(set.map((roll) => roll.total), priority));
    } catch (rollError) {
      setError(rollError instanceof Error ? rollError.message : "No se pudo tirar en la mesa.");
    } finally {
      setRolling(false);
    }
  }

  return (
    <fieldset className="field ability-generator">
      <legend>Características</legend>

      <div className="mode-toggle" role="group" aria-label="Forma de generar las características">
        {(Object.keys(methodLabels) as GenerationMethod[]).map((option) => (
          <button
            key={option}
            type="button"
            className={`button small ${method === option ? "button-primary" : ""}`}
            aria-pressed={method === option}
            onClick={() => chooseMethod(option)}
          >
            {methodLabels[option]}
          </button>
        ))}
      </div>

      {method === "roll" && (
        <>
          <p className="hint">Se tiran 4d6 seis veces; en cada tirada se quita el dado más bajo.</p>
          <div className="spell-search">
            {tables.length > 0 && (
              <select value={tableId} aria-label="Dónde tirar" onChange={(e) => setTableId(e.target.value)}>
                <option value="">Tirar aquí (solo yo)</option>
                {tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    Tirar en la mesa «{table.name}» (el DM lo ve)
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="button button-primary" disabled={rolling} onClick={() => void handleRoll()}>
              {rolling ? "Tirando…" : rolls.length > 0 ? "Volver a tirar" : "🎲 Tirar características"}
            </button>
          </div>
          {rolls.length > 0 && (
            <ul className="rolled-sets">
              {rolls.map((roll, index) => (
                <li key={index}>
                  <strong>{roll.total}</strong>
                  <span className="muted">
                    {roll.rolls.map((value, position) => (
                      <span key={position} className={position === roll.dropped ? "dropped-die" : ""}>
                        {value}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {method === "standard" && <p className="hint">Reparte 15, 14, 13, 12, 10 y 8 como quieras.</p>}

      {(method === "roll" || method === "standard") && values.length === 6 && assignment && (
        <div className="edit-grid">
          {ABILITIES.map((ability) => (
            <label key={ability} className="field">
              <span>{abilityLabels[ability].long}</span>
              <select
                value={assignment[ability] ?? ""}
                onChange={(e) => setAssignment(assignValue(assignment, ability, e.target.value === "" ? null : Number(e.target.value)))}
              >
                <option value="">—</option>
                {values.map((value, index) => (
                  <option key={index} value={index}>
                    {value} ({formatModifier(abilityModifier(value))})
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      {method === "pointBuy" && (
        <>
          <p className="hint">
            Tienes {POINT_BUY_BUDGET} puntos. Cada característica va de 8 a 15; los valores altos cuestan más.{" "}
            <strong>Te quedan {POINT_BUY_BUDGET - pointBuyCost(pointBuy)}.</strong>
          </p>
          <div className="edit-grid">
            {ABILITIES.map((ability) => (
              <div key={ability} className="point-buy-row">
                <span>{abilityLabels[ability].long}</span>
                <button
                  type="button"
                  className="button small"
                  aria-label={`Bajar ${abilityLabels[ability].long}`}
                  disabled={!canAdjustPointBuy(pointBuy, ability, -1)}
                  onClick={() => setPointBuy({ ...pointBuy, [ability]: pointBuy[ability] - 1 })}
                >
                  −
                </button>
                <strong>{pointBuy[ability]}</strong>
                <button
                  type="button"
                  className="button small"
                  aria-label={`Subir ${abilityLabels[ability].long}`}
                  disabled={!canAdjustPointBuy(pointBuy, ability, 1)}
                  onClick={() => setPointBuy({ ...pointBuy, [ability]: pointBuy[ability] + 1 })}
                >
                  +
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {method === "manual" && (
        <div className="edit-grid">
          {ABILITIES.map((ability) => (
            <label key={ability} className="field">
              <span>{abilityLabels[ability].long}</span>
              <input
                type="number"
                min={1}
                max={30}
                value={manual[ability]}
                onChange={(e) => setManual({ ...manual, [ability]: e.target.value })}
              />
            </label>
          ))}
        </div>
      )}

      {error && <p className="field-error">{error}</p>}
      {scores && (
        <p className="hint">
          Base:{" "}
          {ABILITIES.map((ability) => `${abilityLabels[ability].short} ${scores![ability]}`).join(" · ")}. Los aumentos
          de raza o trasfondo se suman aparte.
        </p>
      )}
    </fieldset>
  );
}
