import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import { rollModeLabels, type ShownRoll } from "../../models/tableRoll";
import { criticalKind, describeBreakdown, type RollMode } from "../../rules/dice";
import { useOnlineStatus } from "../pwa/connection";
import { closeTray, dismissIncoming, openTray, roll, setMode, useDice } from "./diceStore";
import { D4Icon } from "./D4Icon";
import AttackOutcomeNote from "../combat/AttackOutcomeNote";

const QUICK_DICE = [4, 6, 8, 10, 12, 20];
const MODES: RollMode[] = ["normal", "advantage", "disadvantage"];

// Bandeja de dados: botón flotante, panel para tirar y avisos de tiradas de otros jugadores.
export default function DiceTray() {
  const dice = useDice();
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const [formula, setFormula] = useState("1d20");

  const { character, table, secret } = dice.context;
  const sharedIn = table ?? (online ? (character?.dmTable ?? null) : null);

  // Con la bandeja abierta, en pantallas anchas la página se angosta para no quedar tapada (ver index.css).
  useEffect(() => {
    document.body.classList.toggle("dice-open", dice.open);
    return () => document.body.classList.remove("dice-open");
  }, [dice.open]);

  // En el teléfono la bandeja es una hoja inferior: se cierra deslizándola hacia abajo desde su encabezado.
  const touchStart = useRef<number | null>(null);
  const onTouchStart = (event: TouchEvent) => {
    touchStart.current = event.touches[0]?.clientY ?? null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    const end = event.changedTouches[0]?.clientY;
    if (start !== null && end !== undefined && end - start > 60) closeTray();
  };

  const rollNow = (text: string, label = "") =>
    void roll({ formula: text, label, character, table, secret: table ? secret : false, online });

  return (
    <>
      {!dice.open && (
        <button type="button" className="dice-fab" aria-label="Abrir dados" onClick={openTray}>
          <D4Icon size="3.1rem" large className="dice-fab-icon" />
        </button>
      )}

      {dice.open && (
        <aside className="dice-tray" aria-label="Dados">
          <div className="dice-tray-header" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <span className="dice-grip" aria-hidden="true" />
            <strong>Dados</strong>
            <button type="button" className="button small" onClick={closeTray} aria-label="Cerrar dados">
              ✕
            </button>
          </div>

          {dice.current && (
            <RollDisplay
              key={dice.current.id}
              roll={dice.current}
              after={
                dice.current.mine && character ? (
                  <AttackOutcomeNote rollId={dice.current.id} attackerName={character.name} />
                ) : null
              }
            />
          )}
          {dice.busy && !dice.current && <p className="muted">Tirando…</p>}
          {dice.error && <p className="field-error">{dice.error}</p>}

          <p className="hint dice-where">
            {sharedIn
              ? `Se comparte en la mesa «${sharedIn.name}»${table && secret ? " (oculta: solo tú la ves)" : ""}.`
              : "Tirada local: solo la ves tú."}
            {character && ` Personaje: ${character.name}.`}
          </p>

          <div className="mode-toggle" role="group" aria-label="Ventaja, desventaja o porcentual">
            {MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className={`button small ${dice.mode === mode ? "button-primary" : ""}`}
                aria-pressed={dice.mode === mode}
                onClick={() => setMode(mode)}
              >
                {rollModeLabels[mode]}
              </button>
            ))}
            <button
              type="button"
              className="button small"
              disabled={dice.busy}
              title="Tira 1d100 con dos d10: decenas y unidades"
              onClick={() => rollNow("1d100", "Porcentual")}
            >
              Porcentual
            </button>
          </div>

          <div className="quick-dice">
            {QUICK_DICE.map((sides) => (
              <button
                key={sides}
                type="button"
                className="button"
                disabled={dice.busy}
                onClick={() => rollNow(`1d${sides}`)}
              >
                d{sides}
              </button>
            ))}
          </div>

          <form
            className="dice-formula"
            onSubmit={(event) => {
              event.preventDefault();
              rollNow(formula);
            }}
          >
            <input
              value={formula}
              aria-label="Fórmula"
              placeholder="2d6+3"
              autoComplete="off"
              onChange={(e) => setFormula(e.target.value)}
            />
            <button type="submit" className="button button-primary" disabled={dice.busy}>
              Tirar
            </button>
          </form>

          {dice.history.length > 0 && (
            <ul className="dice-history">
              {dice.history.slice(0, 8).map((entry) => (
                <li key={entry.id}>
                  <span>
                    {entry.who}
                    {entry.label && ` · ${entry.label}`}
                    {entry.tableName && <span className="muted"> · {entry.tableName}</span>}
                  </span>
                  <strong>{entry.result.total}</strong>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">Toca un bonificador con el dado en la hoja para tirarlo directo.</p>
        </aside>
      )}

      <div className="roll-toasts" aria-live="polite">
        {dice.incoming.map((entry) => (
          <button key={entry.id} type="button" className="roll-toast" onClick={() => dismissIncoming(entry.id)}>
            <RollDisplay roll={entry} compact />
          </button>
        ))}
      </div>
    </>
  );
}

// Muestra una tirada: primero los números giran un momento y luego aparece el resultado.
function RollDisplay({
  roll: shown,
  compact = false,
  after = null,
}: {
  roll: ShownRoll;
  compact?: boolean;
  after?: ReactNode; // aparece cuando el dado ya cayó (si tu ataque impactó)
}) {
  const [rolling, setRolling] = useState(true);
  const [spin, setSpin] = useState(() => randomFace(shown));

  useEffect(() => {
    const interval = setInterval(() => setSpin(randomFace(shown)), 70);
    const stop = setTimeout(() => {
      clearInterval(interval);
      setRolling(false);
    }, 850);
    return () => {
      clearInterval(interval);
      clearTimeout(stop);
    };
  }, [shown]);

  const crit = rolling ? null : criticalKind(shown.result, shown.critOn);

  return (
    <div className={`roll-display ${compact ? "compact" : ""} ${crit ?? ""}`}>
      <div className="roll-meta">
        <span>
          {shown.who}
          {shown.label && ` · ${shown.label}`}
        </span>
        {shown.mode !== "normal" && <span className="item-tag">{rollModeLabels[shown.mode]}</span>}
        {shown.secret && <span className="item-tag">Oculta</span>}
      </div>
      <div className={`roll-total ${rolling ? "rolling" : "landed"}`}>{rolling ? spin : shown.result.total}</div>
      {!rolling && (
        <div className="roll-breakdown">
          {describeBreakdown(shown.result)}
          {crit === "critical" && <strong> · ¡Crítico!</strong>}
          {crit === "fumble" && <strong> · Pifia</strong>}
        </div>
      )}
      {!rolling && after}
    </div>
  );
}

function randomFace(shown: ShownRoll): number {
  const max =
    shown.result.terms.reduce((sum, term) => sum + term.kept.length * term.sides, 0) + Math.abs(shown.result.modifier);
  return 1 + Math.floor(Math.random() * Math.max(2, max));
}
