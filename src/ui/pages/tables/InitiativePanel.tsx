import { useState } from "react";
import {
  addInitiativeEntry,
  endCombat,
  removeInitiativeEntry,
  rollInitiative,
  rollInitiativeFor,
  setInitiativeTurn,
  setInitiativeValue,
  useInitiative,
} from "../../../cloud/initiativeApi";
import type { Character } from "../../../models/character";
import type { GameTable, TableMember } from "../../../models/gameTable";
import { formatBonus, nextTurn, previousTurn, sortInitiative, type InitiativeEntry } from "../../../models/initiative";
import { computeStats } from "../../../rules/characterStats";

interface InitiativePanelProps {
  table: GameTable;
  isDm: boolean;
  userId: string;
  character: Character | null; // el personaje del jugador en esta mesa
  reloadTable: () => void;
  members?: TableMember[]; // solo el DM: para agregar a quien juega sin teléfono
  characters?: Map<string, Character>;
}

// Orden de iniciativa: todos tiran (el d20 lo tira el servidor), la app ordena y el DM marca el turno.
export default function InitiativePanel({
  table,
  isDm,
  userId,
  character,
  reloadTable,
  members = [],
  characters = new Map(),
}: InitiativePanelProps) {
  const { entries, error: loadError, reload } = useInitiative(table.id);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const sorted = sortInitiative(entries);
  const inCombat = table.initiative_round > 0;
  const current = inCombat ? sorted.find((entry) => entry.id === table.initiative_turn) : undefined;
  const mine = sorted.find((entry) => entry.user_id === userId);
  const myTurn = Boolean(current && current.user_id === userId);

  async function run(action: () => Promise<void>, after?: () => void) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      after?.();
      reload();
    } catch (actionError) {
      setMessage(
        actionError instanceof Error
          ? `${actionError.message}${missingSqlHint(actionError.message)}`
          : "Algo salió mal.",
      );
    } finally {
      setBusy(false);
    }
  }

  const changeTurn = (state: { turn: string | null; round: number }) =>
    run(() => setInitiativeTurn(table.id, state.turn, state.round), reloadTable);

  function handleEnd() {
    if (!window.confirm("¿Terminar el combate? Se borra el orden de iniciativa para todos.")) return;
    void run(() => endCombat(table.id), reloadTable);
  }

  return (
    <div className={myTurn ? "panel initiative-panel my-turn" : "panel initiative-panel"}>
      <div className="section-header">
        <h2>Iniciativa</h2>
        {inCombat && <span className="initiative-round">Ronda {table.initiative_round}</span>}
      </div>

      {myTurn && <p className="turn-banner">¡Es tu turno!</p>}
      {!isDm && current && !myTurn && (
        <p className="hint">
          Turno de <strong>{current.name}</strong>.
        </p>
      )}

      {sorted.length === 0 ? (
        <p className="muted">
          {isDm
            ? "Sin combate. Agrega a tus enemigos abajo y pide a tus jugadores que tiren iniciativa."
            : "Cuando empiece un combate, tira tu iniciativa aquí."}
        </p>
      ) : (
        <ol className="initiative-list">
          {sorted.map((entry) => (
            <InitiativeRow
              key={`${entry.id}:${entry.initiative}`}
              entry={entry}
              isCurrent={entry.id === current?.id}
              isMine={entry.user_id === userId}
              isDm={isDm}
              busy={busy}
              onChange={(value) => void run(() => setInitiativeValue(entry.id, value))}
              onRemove={() => void run(() => removeInitiativeEntry(entry.id))}
            />
          ))}
        </ol>
      )}

      {!isDm && <PlayerRoll tableId={table.id} character={character} mine={mine} busy={busy} run={run} />}

      {isDm && (
        <>
          {sorted.length > 0 && (
            <div className="form-actions initiative-controls">
              {inCombat ? (
                <>
                  <button
                    type="button"
                    className="button"
                    disabled={busy}
                    onClick={() => void changeTurn(previousTurn(sorted, table.initiative_turn, table.initiative_round))}
                  >
                    ← Anterior
                  </button>
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={busy}
                    onClick={() => void changeTurn(nextTurn(sorted, table.initiative_turn, table.initiative_round))}
                  >
                    Siguiente turno →
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="button button-primary"
                  disabled={busy}
                  onClick={() => void changeTurn({ turn: sorted[0].id, round: 1 })}
                >
                  Empezar combate
                </button>
              )}
              <button type="button" className="button button-danger" disabled={busy} onClick={handleEnd}>
                Terminar combate
              </button>
            </div>
          )}
          <AddPlayerForm
            tableId={table.id}
            members={members.filter((member) => !sorted.some((entry) => entry.user_id === member.user_id))}
            characters={characters}
            busy={busy}
            run={run}
          />
          <AddEnemyForm tableId={table.id} busy={busy} run={run} />
        </>
      )}

      {(message || loadError) && <p className="field-error">{message || loadError}</p>}
    </div>
  );
}

interface InitiativeRowProps {
  entry: InitiativeEntry;
  isCurrent: boolean;
  isMine: boolean;
  isDm: boolean;
  busy: boolean;
  onChange: (value: number) => void;
  onRemove: () => void;
}

function InitiativeRow({ entry, isCurrent, isMine, isDm, busy, onChange, onRemove }: InitiativeRowProps) {
  const [draft, setDraft] = useState(String(entry.initiative));
  const classes = ["initiative-row", isCurrent ? "current" : "", entry.user_id ? "" : "enemy"].filter(Boolean);

  function commit() {
    const value = Number.parseInt(draft, 10);
    if (Number.isNaN(value) || value === entry.initiative) return setDraft(String(entry.initiative));
    onChange(Math.max(-50, Math.min(100, value)));
  }

  return (
    <li className={classes.join(" ")} aria-current={isCurrent ? "step" : undefined}>
      <span className="initiative-marker" aria-hidden="true">
        {isCurrent ? "▶" : ""}
      </span>
      <span className="initiative-name">
        <strong>{entry.name}</strong>
        {isMine && <span className="item-tag">Tú</span>}
        {!entry.user_id && isDm && <span className="item-tag">Enemigo</span>}
        <span className="muted"> {formatBonus(entry.bonus)}</span>
      </span>
      {isDm ? (
        <input
          className="initiative-value-input"
          type="number"
          inputMode="numeric"
          aria-label={`Iniciativa de ${entry.name}`}
          value={draft}
          disabled={busy}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
      ) : (
        <span className="initiative-value">{entry.initiative}</span>
      )}
      {isDm && (
        <button
          type="button"
          className="button small button-danger"
          aria-label={`Quitar a ${entry.name}`}
          disabled={busy}
          onClick={onRemove}
        >
          ✕
        </button>
      )}
    </li>
  );
}

type Run = (action: () => Promise<void>, after?: () => void) => Promise<void>;

function missingSqlHint(message: string): string {
  if (/roll_initiative_for|row-level security/.test(message)) return " (falta correr supabase/iniciativa-2.sql)";
  if (/table_initiative|initiative_|roll_initiative/.test(message)) return " (falta correr supabase/iniciativa.sql)";
  return "";
}

// El DM mete al orden a un jugador de la mesa (por ejemplo, alguien que juega sin teléfono).
function AddPlayerForm({
  tableId,
  members,
  characters,
  busy,
  run,
}: {
  tableId: string;
  members: TableMember[];
  characters: Map<string, Character>;
  busy: boolean;
  run: Run;
}) {
  const [memberId, setMemberId] = useState("");
  const [fixed, setFixed] = useState("");

  if (members.length === 0) return null;
  const member = members.find((entry) => entry.user_id === memberId);
  const character = member ? characters.get(member.user_id) : undefined;
  const name = character?.name ?? member?.display_name ?? "";
  const bonus = character ? computeStats(character).initiative : 0;
  const fixedValue = Number.parseInt(fixed, 10);

  function done() {
    setMemberId("");
    setFixed("");
  }

  return (
    <details className="add-enemy">
      <summary>Agregar jugador</summary>
      <div className="add-player-fields">
        <label className="field">
          <span>Jugador</span>
          <select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            <option value="">Elige…</option>
            {members.map((entry) => {
              const linked = characters.get(entry.user_id);
              return (
                <option key={entry.user_id} value={entry.user_id}>
                  {linked ? `${linked.name} (${entry.display_name})` : entry.display_name}
                </option>
              );
            })}
          </select>
        </label>
        <label className="field">
          <span>Valor (si ya tiró)</span>
          <input
            type="number"
            inputMode="numeric"
            value={fixed}
            placeholder="—"
            onChange={(e) => setFixed(e.target.value)}
          />
        </label>
      </div>
      <div className="form-actions">
        <button
          type="button"
          className="button button-primary"
          disabled={busy || !member}
          onClick={() => member && void run(() => rollInitiativeFor(tableId, member.user_id, name, bonus), done)}
        >
          Tirar por él ({formatBonus(bonus)})
        </button>
        <button
          type="button"
          className="button"
          disabled={busy || !member || Number.isNaN(fixedValue)}
          onClick={() =>
            member &&
            void run(
              () => addInitiativeEntry(tableId, name, Math.max(-50, Math.min(100, fixedValue)), bonus, member.user_id),
              done,
            )
          }
        >
          Agregar con el valor
        </button>
      </div>
      <p className="hint">
        Para quien juega sin teléfono o con dados físicos. Queda como jugador (no como enemigo) y, si abre la app, le
        sale su turno.
      </p>
    </details>
  );
}

function PlayerRoll({
  tableId,
  character,
  mine,
  busy,
  run,
}: {
  tableId: string;
  character: Character | null;
  mine: InitiativeEntry | undefined;
  busy: boolean;
  run: Run;
}) {
  if (mine) return null;
  if (!character) return <p className="hint">Elige tu personaje arriba para tirar iniciativa con su bonificador.</p>;
  const bonus = computeStats(character).initiative;
  return (
    <div className="form-actions">
      <button
        type="button"
        className="button button-primary"
        disabled={busy}
        onClick={() => void run(() => rollInitiative(tableId, character.name, bonus))}
      >
        Tirar iniciativa ({formatBonus(bonus)})
      </button>
    </div>
  );
}

function AddEnemyForm({ tableId, busy, run }: { tableId: string; busy: boolean; run: Run }) {
  const [name, setName] = useState("");
  const [bonus, setBonus] = useState("0");
  const [count, setCount] = useState("1");
  const [fixed, setFixed] = useState("");

  const cleanName = name.trim();
  const bonusValue = Math.max(-30, Math.min(30, Number.parseInt(bonus, 10) || 0));
  const countValue = Math.max(1, Math.min(10, Number.parseInt(count, 10) || 1));
  const names = countValue === 1 ? [cleanName] : Array.from({ length: countValue }, (_, i) => `${cleanName} ${i + 1}`);

  function handleAdd(roll: boolean) {
    if (cleanName === "") return;
    const fixedValue = Number.parseInt(fixed, 10);
    void run(
      async () => {
        for (const entryName of names) {
          if (roll || Number.isNaN(fixedValue)) await rollInitiative(tableId, entryName, bonusValue);
          else await addInitiativeEntry(tableId, entryName, Math.max(-50, Math.min(100, fixedValue)), bonusValue);
        }
      },
      () => {
        setName("");
        setFixed("");
        setCount("1");
      },
    );
  }

  return (
    <details className="add-enemy">
      <summary>Agregar enemigos</summary>
      <div className="add-enemy-fields">
        <label className="field">
          <span>Nombre</span>
          <input value={name} maxLength={50} placeholder="Ej. Goblin" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Bonif.</span>
          <input type="number" inputMode="numeric" value={bonus} onChange={(e) => setBonus(e.target.value)} />
        </label>
        <label className="field">
          <span>Cuántos</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={10}
            value={count}
            onChange={(e) => setCount(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Valor (opcional)</span>
          <input
            type="number"
            inputMode="numeric"
            value={fixed}
            placeholder="—"
            onChange={(e) => setFixed(e.target.value)}
          />
        </label>
      </div>
      <div className="form-actions">
        <button
          type="button"
          className="button button-primary"
          disabled={busy || cleanName === ""}
          onClick={() => handleAdd(true)}
        >
          Tirar y agregar
        </button>
        <button
          type="button"
          className="button"
          disabled={busy || cleanName === "" || fixed.trim() === ""}
          onClick={() => handleAdd(false)}
        >
          Agregar con el valor
        </button>
      </div>
      <p className="hint">
        Las tiradas de tus enemigos son ocultas: tus jugadores solo ven el orden. Con "Cuántos" se numeran solos (Goblin
        1, Goblin 2…).
      </p>
    </details>
  );
}
