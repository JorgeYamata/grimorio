import { useEffect, useState } from "react";
import { useCloudState } from "../../../cloud/cloudSync";
import { clearTableRolls, listTableRolls } from "../../../cloud/rollsApi";
import type { Character } from "../../../models/character";
import { rollModeLabels, tableRollToShown, type ShownRoll } from "../../../models/tableRoll";
import { criticalKind, describeBreakdown } from "../../../rules/dice";
import { openTray, rollsForTable, setDiceContext, useDice } from "../../dice/diceStore";

interface TableRollsPanelProps {
  tableId: string;
  tableName: string;
  isDm: boolean;
  character: Character | null; // el personaje del jugador en esta mesa
}

// Tiradas de la mesa, en vivo. Mientras estás aquí, la bandeja de dados tira en esta mesa.
export default function TableRollsPanel({ tableId, tableName, isDm, character }: TableRollsPanelProps) {
  const cloud = useCloudState();
  const dice = useDice();
  const [loaded, setLoaded] = useState<ShownRoll[]>([]);
  const [secret, setSecret] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    setDiceContext({ table: { id: tableId, name: tableName }, character, secret: isDm && secret });
    return () => setDiceContext({ table: null, character: null, secret: false });
  }, [tableId, tableName, character, isDm, secret]);

  useEffect(() => {
    let cancelled = false;
    listTableRolls(tableId)
      .then((rolls) => {
        if (!cancelled) setLoaded(rolls.map((entry) => tableRollToShown(entry, cloud.userId, tableName)));
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las tiradas.");
      });
    return () => {
      cancelled = true;
    };
  }, [tableId, tableName, cloud.userId, reloadKey]);

  // Las que llegaron en vivo (o que hice yo) más las que ya estaban guardadas, sin repetir.
  const live = rollsForTable(dice.history, tableId);
  const seen = new Set<string>();
  const rolls = [...live, ...loaded]
    .filter((entry) => (seen.has(entry.id) ? false : (seen.add(entry.id), true)))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 30);

  async function handleClear() {
    if (!window.confirm("¿Borrar el historial de tiradas de esta mesa para todos?")) return;
    try {
      await clearTableRolls(tableId);
      setLoaded([]);
      setReloadKey((key) => key + 1);
    } catch (clearError) {
      setError(clearError instanceof Error ? clearError.message : "No se pudo limpiar.");
    }
  }

  return (
    <div className="panel">
      <div className="section-header">
        <h2>Tiradas de la mesa</h2>
        <button type="button" className="button button-primary small" onClick={openTray}>
          🎲 Tirar
        </button>
      </div>
      <p className="hint">
        Todos los de la mesa ven cada tirada al instante. Los dados los tira el servidor, así nadie puede cambiar el
        resultado.{" "}
        {isDm
          ? "Como DM puedes hacer tiradas ocultas que solo ves tú."
          : character
            ? `Tiras como ${character.name}; también desde los botones 🎲 de su hoja.`
            : "Enlaza tu personaje arriba para tirar con su nombre."}
      </p>
      {isDm && (
        <div className="checkbox-row">
          <label className="checkbox">
            <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} />
            Tiradas ocultas (solo las veo yo)
          </label>
          <button type="button" className="button small" onClick={() => void handleClear()}>
            Limpiar historial
          </button>
        </div>
      )}
      {error && <p className="field-error">{error}</p>}

      {rolls.length === 0 ? (
        <p className="muted">Todavía nadie tira en esta mesa.</p>
      ) : (
        <ul className="table-rolls">
          {rolls.map((entry, index) => {
            const crit = criticalKind(entry.result);
            return (
              <li key={entry.id} className={[crit ?? "", index === 0 ? "roll-latest" : ""].join(" ").trim()}>
                <div>
                  <strong>{entry.who}</strong>
                  {entry.label && <span> · {entry.label}</span>}
                  {entry.mode !== "normal" && <span className="item-tag">{rollModeLabels[entry.mode]}</span>}
                  {entry.secret && <span className="item-tag">Oculta</span>}
                  <p className="hint">
                    {describeBreakdown(entry.result)} · {new Date(entry.at).toLocaleTimeString("es-MX")}
                    {crit === "critical" && " · ¡Crítico!"}
                    {crit === "fumble" && " · Pifia"}
                  </p>
                </div>
                <span className="table-roll-total">{entry.result.total}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
