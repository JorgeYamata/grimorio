import { useState } from "react";
import type { CombatLogEntry, CombatLogKind } from "../../../models/combatLog";
import { rollModeLabels } from "../../../models/tableRoll";
import RollDice from "../../dice/RollDice";

interface CombatLogProps {
  entries: CombatLogEntry[];
  onClear: () => void;
}

const FILTERS: { id: CombatLogKind | "all"; label: string }[] = [
  { id: "all", label: "Todo" },
  { id: "roll", label: "Tiradas" },
  { id: "hit", label: "Golpes" },
  { id: "save", label: "Salvaciones" },
];

const TONE_TEXT: Record<string, string> = {
  critical: "¡Crítico!",
  fumble: "Pifia",
  passed: "Éxito",
  failed: "Fallo",
};

// Solo el DM: lo que pasó en el combate en un solo lugar. Se pliega entero y cada tirada se abre para ver
// sus dados.
export default function CombatLog({ entries, onClear }: CombatLogProps) {
  const [filter, setFilter] = useState<CombatLogKind | "all">("all");
  const shown = filter === "all" ? entries : entries.filter((entry) => entry.kind === filter);

  return (
    <details className="combat-log" open>
      <summary>
        <h3>Registro de combate</h3>
        <span className="muted">{entries.length === 0 ? "vacío" : `${entries.length}`}</span>
      </summary>
      {entries.length === 0 ? (
        <p className="muted">Aquí aparecen las tiradas, los golpes a tus criaturas y las salvaciones que pidas.</p>
      ) : (
        <>
          <div className="combat-log-tools">
            <div className="chip-list" role="group" aria-label="Qué mostrar">
              {FILTERS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={filter === option.id ? "chip active" : "chip"}
                  aria-pressed={filter === option.id}
                  onClick={() => setFilter(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button type="button" className="button small" onClick={onClear}>
              Limpiar
            </button>
          </div>
          {shown.length === 0 ? (
            <p className="muted">Nada de este tipo todavía.</p>
          ) : (
            <ul className="combat-log-list">
              {shown.map((entry) => (
                <CombatLogRow key={entry.id} entry={entry} />
              ))}
            </ul>
          )}
        </>
      )}
    </details>
  );
}

function CombatLogRow({ entry }: { entry: CombatLogEntry }) {
  const time = new Date(entry.at).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  const line = (
    <>
      <span className="combat-log-main">
        <strong>{entry.who}</strong> {entry.kind === "hit" ? entry.text : `· ${entry.text}`}
        {entry.mode !== "normal" && <span className="item-tag">{rollModeLabels[entry.mode]}</span>}
        {entry.secret && <span className="item-tag">Oculta</span>}
        {entry.tone && TONE_TEXT[entry.tone] && (
          <span className={`combat-log-tone ${entry.tone}`}>{TONE_TEXT[entry.tone]}</span>
        )}
        <span className="combat-log-meta">
          {entry.detail && `${entry.detail} · `}
          {time}
        </span>
      </span>
      {entry.total !== null && entry.kind !== "hit" && <span className="combat-log-total">{entry.total}</span>}
    </>
  );

  return (
    <li className={`combat-log-row ${entry.kind}${entry.tone ? ` ${entry.tone}` : ""}`}>
      {entry.roll ? (
        <details>
          <summary>{line}</summary>
          <RollDice result={entry.roll} />
        </details>
      ) : (
        <div className="combat-log-line">{line}</div>
      )}
    </li>
  );
}
