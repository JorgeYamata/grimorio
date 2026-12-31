import { useEffect, useState } from "react";
import { useTableRolls } from "./useTableRolls";
import type { Character } from "../../../models/character";
import { rollModeLabels } from "../../../models/tableRoll";
import { criticalKind, describeBreakdown } from "../../../rules/dice";
import { openTray, setDiceContext } from "../../dice/diceStore";
import RollDice from "../../dice/RollDice";
import { D4Icon } from "../../dice/D4Icon";

interface TableRollsPanelProps {
  tableId: string;
  tableName: string;
  isDm: boolean;
  character: Character | null; // el personaje del jugador en esta mesa
  showList?: boolean; // el DM ve las tiradas en el registro de combate
}

// Tiradas de la mesa, en vivo. Mientras estás aquí, la bandeja de dados tira en esta mesa.
export default function TableRollsPanel({
  tableId,
  tableName,
  isDm,
  character,
  showList = true,
}: TableRollsPanelProps) {
  const { rolls, error, clear } = useTableRolls(tableId, tableName);
  const [secret, setSecret] = useState(false);

  useEffect(() => {
    setDiceContext({ table: { id: tableId, name: tableName }, character, secret: isDm && secret });
    return () => setDiceContext({ table: null, character: null, secret: false });
  }, [tableId, tableName, character, isDm, secret]);

  async function handleClear() {
    if (!window.confirm("¿Borrar el historial de tiradas de esta mesa para todos?")) return;
    await clear();
  }

  return (
    <div className="panel">
      <div className="section-header">
        <h2>Tiradas de la mesa</h2>
        <button type="button" className="button button-primary small" onClick={openTray}>
          <D4Icon size="1.05em" className="roll-icon" /> Tirar
        </button>
      </div>
      <p className="hint">
        Todos los de la mesa ven cada tirada al instante. Los dados los tira el servidor, así nadie puede cambiar el
        resultado.{" "}
        {isDm
          ? `Como DM puedes hacer tiradas ocultas que solo ves tú.${showList ? "" : " Las tiradas salen en el registro de combate."}`
          : character
            ? `Tiras como ${character.name}; también desde los botones de dado de su hoja.`
            : "Enlaza tu personaje arriba para tirar con su nombre."}
      </p>
      {isDm && (
        <div className="checkbox-row">
          <label className="checkbox">
            <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} />
            Tiradas ocultas (solo las veo yo)
          </label>
          {showList && (
            <button type="button" className="button small" onClick={() => void handleClear()}>
              Limpiar historial
            </button>
          )}
        </div>
      )}
      {error && <p className="field-error">{error}</p>}

      {!showList ? null : rolls.length === 0 ? (
        <p className="muted">Todavía nadie tira en esta mesa.</p>
      ) : (
        // Cerrado por defecto: es una pastilla que se abre cuando hace falta, para no estorbar en la página.
        <details className="rolls-pill">
          <summary>
            Historial de tiradas ({rolls.length})
            <span className="rolls-pill-last">
              Última: {rolls[0].who}
              {rolls[0].label && ` · ${rolls[0].label}`} → <strong>{rolls[0].result.total}</strong>
            </span>
          </summary>
          <ul className="table-rolls">
            {rolls.map((entry, index) => {
              const crit = criticalKind(entry.result, entry.critOn);
              return (
                <li key={entry.id} className={[crit ?? "", index === 0 ? "roll-latest" : ""].join(" ").trim()}>
                  <div>
                    <strong>{entry.who}</strong>
                    {entry.label && <span> · {entry.label}</span>}
                    {entry.mode !== "normal" && <span className="item-tag">{rollModeLabels[entry.mode]}</span>}
                    {entry.secret && <span className="item-tag">Oculta</span>}
                    <details className="roll-breakdown">
                      <summary className="hint">
                        {describeBreakdown(entry.result)} · {new Date(entry.at).toLocaleTimeString("es-MX")}
                        {crit === "critical" && " · ¡Crítico!"}
                        {crit === "fumble" && " · Pifia"}
                      </summary>
                      <RollDice result={entry.result} />
                    </details>
                  </div>
                  <span className="table-roll-total">{entry.result.total}</span>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
