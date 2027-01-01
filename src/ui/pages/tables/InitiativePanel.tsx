import { lazy, Suspense, useEffect, useState } from "react";
import {
  addInitiativeEntry,
  endCombat,
  listEnemyHp,
  removeInitiativeEntry,
  rollInitiative,
  rollInitiativeFor,
  rollMonsterInitiative,
  setEnemyHp,
  setEntryConditions,
  setInitiativeTurn,
  setInitiativeValue,
  setShowHits,
  useEnemyHits,
  useInitiative,
} from "../../../cloud/initiativeApi";
import { sendCondition } from "../../../cloud/damageApi";
import { clearCombatHistory, usePlayerSaveResults } from "../../../cloud/playerSavesApi";
import { useSaveRequests } from "../../../cloud/savesApi";
import { totalLevel, type Character } from "../../../models/character";
import type { GameTable, TableMember } from "../../../models/gameTable";
import {
  applyHpChange,
  enemyEntries,
  formatBonus,
  expiringConditions,
  nextTurn,
  previousTurn,
  sortInitiative,
  type EnemyHp,
  type InitiativeEntry,
} from "../../../models/initiative";
import { computeStats } from "../../../rules/characterStats";
import { CONDITIONS, toggleCondition } from "../../../rules/core/conditions";
import HitEnemyForm from "../../damage/HitEnemyForm";
import { conditionLabels } from "../../labels";
import AskPlayerSave from "./AskPlayerSave";
import PlayerSaveResults from "./PlayerSaveResults";
import { adviceFor } from "../../dice/advice";
import { describeAdvice } from "../../../rules/core/advantage";
import CombatLog from "./CombatLog";
import { useTableRolls } from "./useTableRolls";
import { buildCombatLog } from "../../../models/combatLog";
import { hpPercent, summarizeCharacter } from "../../../models/gameTable";

// La ficha del monstruo trae el bestiario (~0,5 MB): se descarga solo al abrir una.
const EnemySheet = lazy(() => import("./EnemySheet"));
const SaveRequestCard = lazy(() => import("./SaveRequestCard"));
const EndCombatPanel = lazy(() => import("./EndCombatPanel"));
const MonsterPicker = lazy(() => import("./MonsterPicker"));

const conditionName = (id: string) => conditionLabels[id as keyof typeof conditionLabels] ?? id;

const SECRET_KEY = "grimorio.enemyRollsSecret";

function readSecretRolls(): boolean {
  try {
    return window.localStorage.getItem(SECRET_KEY) !== "no";
  } catch {
    return true;
  }
}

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
  const [openSheet, setOpenSheet] = useState<string | null>(null);
  const [secretRolls, setSecretRolls] = useState(readSecretRolls);
  const enemyHp = useEnemyHp(table.id, isDm, entries);
  const hits = useEnemyHits(table.id, isDm, enemyHp.reload); // golpes de los jugadores (solo el DM)
  const saveRequests = useSaveRequests(table.id, isDm); // salvaciones que piden los jugadores (solo el DM)
  const [saveLog, setSaveLog] = useState<string[] | null>(null);
  const playerSaves = usePlayerSaveResults(table.id, isDm); // salvaciones que el DM pidió a los jugadores
  const [ending, setEnding] = useState(false); // panel de XP al terminar el combate
  // Historial limpiado: se esconde al momento (y se borra en la nube si ya corrieron limpiar-historial.sql).
  const [clearedAt, setClearedAt] = useState(0);
  const visibleSaves = playerSaves.filter(
    (save) => save.status === "pending" || Date.parse(save.created_at) > clearedAt,
  );
  const tableRolls = useTableRolls(table.id, table.name, isDm);

  // withRolls: también borra las tiradas de la mesa (al terminar el combate solo se esconden).
  async function clearHistory(withRolls = false) {
    setClearedAt(Date.now());
    try {
      if (withRolls) await tableRolls.clear();
      await clearCombatHistory(table.id);
    } catch {
      setMessage(
        "Se escondió el historial, pero para borrarlo de la nube falta correr supabase/limpiar-historial.sql.",
      );
    }
  }

  const sorted = sortInitiative(entries);
  const inCombat = table.initiative_round > 0;
  const current = inCombat ? sorted.find((entry) => entry.id === table.initiative_turn) : undefined;
  const mine = sorted.find((entry) => entry.user_id === userId);
  const myTurn = Boolean(current && current.user_id === userId);

  // A quién pueden atacar los enemigos: los jugadores en el orden (o, si aún no tiran, los de la mesa).
  const playerEntries = sorted.filter((entry) => entry.user_id);
  const targets = (
    playerEntries.length > 0
      ? playerEntries.map((entry) => ({ id: entry.user_id!, name: entry.name }))
      : members.map((member) => ({
          id: member.user_id,
          name: characters.get(member.user_id)?.name ?? member.display_name,
        }))
  ).map((target) => {
    const sheet = characters.get(target.id);
    const member = members.find((entry) => entry.user_id === target.id);
    return {
      ...target,
      ac: sheet ? summarizeCharacter(sheet).armorClass : null,
      characterId: member?.character_id ?? null,
    };
  });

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

  // Al pasar el turno se quitan solos los estados que terminan (p. ej. el aturdido del Golpe aturdidor).
  const changeTurn = (state: { turn: string | null; round: number }) =>
    run(async () => {
      const ending = { turn: table.initiative_turn, round: table.initiative_round };
      for (const change of expiringConditions(entries, ending, state)) {
        await setEntryConditions(change.id, change.conditions, change.ends);
      }
      await setInitiativeTurn(table.id, state.turn, state.round);
    }, reloadTable);

  function finishCombat() {
    void run(
      () => endCombat(table.id),
      () => {
        setEnding(false);
        void clearHistory(); // el combate terminó: su historial ya no sirve
        reloadTable();
      },
    );
  }

  function sheetOf(entry: InitiativeEntry): Character | null {
    if (!entry.user_id) return null;
    if (entry.user_id === userId) return character;
    return isDm ? (characters.get(entry.user_id) ?? null) : null;
  }

  // Estados que ve cada fila: los de la criatura (todos los ven) o los de la hoja del jugador.
  function conditionsOf(entry: InitiativeEntry): string[] {
    return entry.user_id ? (sheetOf(entry)?.combat.conditions ?? []) : entry.conditions;
  }

  // Solo el DM: a una criatura se le cambia aquí; a un jugador se le manda y su app lo pone en su hoja.
  function toggleEntryCondition(entry: InitiativeEntry, condition: string) {
    const current = conditionsOf(entry);
    if (!entry.user_id) {
      const next = toggleCondition(current, condition);
      // Si el DM lo quita a mano, ya no hace falta quitarlo solo después.
      const ends = entry.condition_ends.length
        ? entry.condition_ends.filter((end) => next.includes(end.condition))
        : undefined;
      void run(() => setEntryConditions(entry.id, next, ends));
      return;
    }
    const member = members.find((item) => item.user_id === entry.user_id);
    void run(async () => {
      await sendCondition({
        tableId: table.id,
        targetUser: entry.user_id!,
        characterId: member?.character_id ?? null,
        source: "El DM",
        condition,
        add: !current.includes(condition),
      });
    });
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

      {isDm && sorted.some((entry) => entry.monster_id) && (
        <div className="enemy-roll-mode">
          <span className="muted">Tiradas de los enemigos:</span>
          <div className="mode-switch" role="group" aria-label="Tiradas de los enemigos">
            {[
              { value: true, label: "Ocultas" },
              { value: false, label: "A la vista" },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={secretRolls === option.value}
                onClick={() => {
                  setSecretRolls(option.value);
                  try {
                    window.localStorage.setItem(SECRET_KEY, option.value ? "si" : "no");
                  } catch {
                    // vale solo mientras la app esté abierta
                  }
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {isDm && sorted.some((entry) => !entry.user_id) && (
        <div className="enemy-roll-mode">
          <span className="muted">Los jugadores ven si impactan:</span>
          <div className="mode-switch" role="group" aria-label="Los jugadores ven si sus ataques impactan">
            {[
              { value: true, label: "Sí" },
              { value: false, label: "No, yo les digo" },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={table.show_hits === option.value}
                onClick={() => void run(() => setShowHits(table.id, option.value), reloadTable)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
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
              hp={isDm ? enemyHp.map.get(entry.id) : undefined}
              onHp={(hp) => void run(() => setEnemyHp(table.id, entry.id, hp), enemyHp.reload)}
              conditions={conditionsOf(entry)}
              concentrating={Boolean(sheetOf(entry)?.spellcasting.concentration)}
              onToggleCondition={isDm ? (condition) => toggleEntryCondition(entry, condition) : undefined}
              sheetOpen={openSheet === entry.id}
              onToggleSheet={() => setOpenSheet(openSheet === entry.id ? null : entry.id)}
              sheet={
                isDm && entry.monster_id && openSheet === entry.id ? (
                  <Suspense fallback={<p className="muted">Abriendo la ficha…</p>}>
                    <EnemySheet
                      monsterId={entry.monster_id}
                      displayName={entry.name}
                      rollTarget={{ table: { id: table.id, name: table.name }, secret: secretRolls }}
                      targets={targets}
                    />
                  </Suspense>
                ) : null
              }
            />
          ))}
        </ol>
      )}

      {!isDm && <PlayerRoll tableId={table.id} character={character} mine={mine} busy={busy} run={run} />}
      {!isDm && inCombat && (
        <HitEnemyForm enemies={enemyEntries(sorted)} attackerName={character?.name ?? mine?.name ?? "Jugador"} />
      )}

      {isDm && saveRequests.requests.length > 0 && (
        <div className="save-requests">
          <h3>Salvaciones que piden tus jugadores</h3>
          <Suspense fallback={<p className="muted">Cargando…</p>}>
            {saveRequests.requests.map((request) => (
              <SaveRequestCard
                key={request.id}
                request={request}
                entries={sorted}
                hp={enemyHp.map}
                table={{ id: table.id, name: table.name }}
                secret={secretRolls}
                onResolved={(lines) => {
                  setSaveLog(lines);
                  enemyHp.reload();
                  saveRequests.reload();
                }}
              />
            ))}
          </Suspense>
        </div>
      )}

      {isDm && saveLog && (
        <div className="enemy-hits">
          <div className="section-header">
            <h3>Resultado de las salvaciones</h3>
            <button type="button" className="button small" onClick={() => setSaveLog(null)}>
              ✕
            </button>
          </div>
          <ul>
            {saveLog.map((line, index) => (
              <li key={index}>{index === 0 ? <strong>{line}</strong> : line}</li>
            ))}
          </ul>
        </div>
      )}

      {isDm && visibleSaves.length > 0 && (
        <PlayerSaveResults
          tableId={table.id}
          saves={visibleSaves}
          onClear={() => void clearHistory()}
          nameOf={(userId) => targets.find((target) => target.id === userId)?.name ?? "Jugador"}
        />
      )}

      {isDm && (
        <CombatLog
          entries={buildCombatLog({
            rolls: tableRolls.rolls,
            hits,
            saves: playerSaves,
            nameOf: (id) => targets.find((target) => target.id === id)?.name ?? "Jugador",
            since: clearedAt,
          })}
          onClear={() => {
            if (window.confirm("¿Limpiar el registro de combate (tiradas, golpes y salvaciones) para todos?")) {
              void clearHistory(true);
            }
          }}
        />
      )}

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
              <button
                type="button"
                className="button button-danger"
                disabled={busy}
                aria-expanded={ending}
                onClick={() => setEnding(!ending)}
              >
                Terminar combate
              </button>
            </div>
          )}
          {sorted.length > 0 && ending && (
            <Suspense fallback={<p className="muted">Cargando…</p>}>
              <EndCombatPanel
                tableId={table.id}
                entries={sorted}
                hp={enemyHp.map}
                players={targets.map((target) => ({
                  userId: target.id,
                  characterId: target.characterId,
                  name: target.name,
                }))}
                busy={busy}
                onEnd={finishCombat}
                onCancel={() => setEnding(false)}
              />
            </Suspense>
          )}
          <AddPlayerForm
            tableId={table.id}
            members={members.filter((member) => !sorted.some((entry) => entry.user_id === member.user_id))}
            characters={characters}
            busy={busy}
            run={run}
          />
          <details className="add-enemy monster-picker-box" open={sorted.length === 0}>
            <summary>Agregar criaturas del bestiario</summary>
            <Suspense fallback={<p className="muted">Cargando el bestiario…</p>}>
              <MonsterPicker
                tableId={table.id}
                edition={table.edition === "2024" ? "2024" : "2014"}
                partyLevels={members
                  .map((member) => characters.get(member.user_id))
                  .filter((sheet): sheet is Character => Boolean(sheet && sheet.deletedAt === null))
                  .map((sheet) => totalLevel(sheet))}
                enemyMonsterIds={sorted.flatMap((entry) =>
                  !entry.user_id && entry.monster_id ? [entry.monster_id] : [],
                )}
              />
            </Suspense>
          </details>
          <AddEnemyForm tableId={table.id} busy={busy} run={run} />
          <details className="add-enemy">
            <summary>Pedir salvación a jugadores</summary>
            <p className="hint">
              Para trampas o efectos que no vienen de una ficha. Las acciones de tus criaturas que piden salvación
              tienen su propio botón en su Ficha.
            </p>
            <AskPlayerSave
              table={{ id: table.id, name: table.name }}
              targets={targets.map((target) => ({ id: target.id, name: target.name, characterId: target.characterId }))}
              secret={secretRolls}
            />
          </details>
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
  hp?: EnemyHp; // solo el DM, solo enemigos con PG
  onHp: (hp: EnemyHp) => void;
  conditions: string[];
  concentrating: boolean; // el jugador mantiene un hechizo de concentración
  onToggleCondition?: (condition: string) => void; // solo el DM
  sheetOpen: boolean;
  onToggleSheet: () => void;
  sheet: React.ReactNode;
}

function InitiativeRow({
  entry,
  isCurrent,
  isMine,
  isDm,
  busy,
  onChange,
  onRemove,
  hp,
  onHp,
  conditions,
  concentrating,
  onToggleCondition,
  sheetOpen,
  onToggleSheet,
  sheet,
}: InitiativeRowProps) {
  const [draft, setDraft] = useState(String(entry.initiative));
  const [editingHp, setEditingHp] = useState(false);
  const [editingConditions, setEditingConditions] = useState(false);
  const down = hp !== undefined && hp.current === 0;
  const classes = [
    "initiative-row",
    isCurrent ? "current" : "",
    entry.user_id ? "" : "enemy",
    down ? "down" : "",
  ].filter(Boolean);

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
        {hp && (
          <button
            type="button"
            className="enemy-hp-chip"
            aria-expanded={editingHp}
            onClick={() => setEditingHp(!editingHp)}
          >
            {down ? "Derrotado" : `PG ${hp.current}/${hp.max}`}
          </button>
        )}
        {onToggleCondition && (
          <button
            type="button"
            className="button small"
            aria-expanded={editingConditions}
            onClick={() => setEditingConditions(!editingConditions)}
          >
            Estados
          </button>
        )}
        {isDm && entry.monster_id && (
          <button type="button" className="button small" aria-expanded={sheetOpen} onClick={onToggleSheet}>
            {sheetOpen ? "Cerrar ficha" : "Ficha"}
          </button>
        )}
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
      {hp && (
        <div className="initiative-extra enemy-hp-bar" aria-hidden="true">
          <span style={{ width: `${hpPercent(hp.current, hp.max)}%` }} />
        </div>
      )}
      {(conditions.length > 0 || concentrating) && (
        <div className="initiative-extra initiative-conditions">
          {concentrating && <span className="condition-tag concentrating">Concentración</span>}
          {conditions.map((condition) => (
            <span key={condition} className="condition-tag">
              {conditionName(condition)}
            </span>
          ))}
        </div>
      )}
      {onToggleCondition && editingConditions && (
        <div className="initiative-extra chip-list condition-picker">
          {CONDITIONS.map((id) => {
            const active = conditions.includes(id);
            return (
              <button
                key={id}
                type="button"
                className={`chip ${active ? "active" : ""}`}
                aria-pressed={active}
                disabled={busy}
                onClick={() => onToggleCondition(id)}
              >
                {conditionLabels[id]}
              </button>
            );
          })}
        </div>
      )}
      {hp && editingHp && (
        <HpEditor
          hp={hp}
          busy={busy}
          onApply={(next) => {
            onHp(next);
            setEditingHp(false);
          }}
        />
      )}
      {sheet && <div className="initiative-extra">{sheet}</div>}
    </li>
  );
}

// Daño o curación a un enemigo (el DM escribe la cantidad).
function HpEditor({ hp, busy, onApply }: { hp: EnemyHp; busy: boolean; onApply: (hp: EnemyHp) => void }) {
  const [amount, setAmount] = useState("");
  const value = Number.parseInt(amount, 10);
  const valid = !Number.isNaN(value) && value > 0;

  return (
    <div className="initiative-extra enemy-hp-editor">
      <input
        type="number"
        inputMode="numeric"
        min={1}
        placeholder="Cantidad"
        aria-label="Cantidad de daño o curación"
        value={amount}
        autoFocus
        onChange={(e) => setAmount(e.target.value)}
      />
      <button
        type="button"
        className="button small button-danger"
        disabled={busy || !valid}
        onClick={() => onApply(applyHpChange(hp, value))}
      >
        Daño
      </button>
      <button
        type="button"
        className="button small"
        disabled={busy || !valid}
        onClick={() => onApply(applyHpChange(hp, -value))}
      >
        Curar
      </button>
    </div>
  );
}

// PG de los enemigos (solo el DM). Se vuelven a leer cuando cambia la lista.
function useEnemyHp(tableId: string, isDm: boolean, entries: InitiativeEntry[]) {
  const [map, setMap] = useState<Map<string, EnemyHp>>(() => new Map());
  const [reloadKey, setReloadKey] = useState(0);
  const entriesKey = entries.map((entry) => entry.id).join(",");

  useEffect(() => {
    if (!isDm) return;
    let cancelled = false;
    listEnemyHp(tableId)
      .then((result) => {
        if (!cancelled) setMap(result);
      })
      .catch(() => undefined); // sin iniciativa-3.sql: simplemente no hay PG
    return () => {
      cancelled = true;
    };
  }, [tableId, isDm, entriesKey, reloadKey]);

  return { map, reload: () => setReloadKey((key) => key + 1) };
}

type Run = (action: () => Promise<void>, after?: () => void) => Promise<void>;

function missingSqlHint(message: string): string {
  if (/roll_initiative_monster|table_initiative_hp|monster_id/.test(message))
    return " (falta correr supabase/iniciativa-3.sql)";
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
  // Ventaja por rasgos o condiciones (Instinto salvaje, invisible en 2024…) y penalizador de agotamiento 2024.
  const advice = adviceFor(character, { kind: "initiative" });
  const bonus = computeStats(character).initiative + advice.penalty;
  const why = describeAdvice(advice);
  return (
    <div className="form-actions">
      <button
        type="button"
        className="button button-primary"
        disabled={busy}
        onClick={() => void run(() => rollInitiative(tableId, character.name, bonus, advice.mode))}
      >
        Tirar iniciativa ({formatBonus(bonus)}
        {advice.mode === "advantage" ? ", con ventaja" : advice.mode === "disadvantage" ? ", con desventaja" : ""})
      </button>
      {why && <p className="hint">Por {why}.</p>}
    </div>
  );
}

function AddEnemyForm({ tableId, busy, run }: { tableId: string; busy: boolean; run: Run }) {
  const [name, setName] = useState("");
  const [bonus, setBonus] = useState("0");
  const [count, setCount] = useState("1");
  const [fixed, setFixed] = useState("");
  const [hp, setHp] = useState("");

  const cleanName = name.trim();
  const bonusValue = Math.max(-30, Math.min(30, Number.parseInt(bonus, 10) || 0));
  const countValue = Math.max(1, Math.min(10, Number.parseInt(count, 10) || 1));
  const names = countValue === 1 ? [cleanName] : Array.from({ length: countValue }, (_, i) => `${cleanName} ${i + 1}`);

  function handleAdd(roll: boolean) {
    if (cleanName === "") return;
    const fixedValue = Number.parseInt(fixed, 10);
    void run(
      async () => {
        const hpValue = Number.parseInt(hp, 10) > 0 ? Math.min(9999, Number.parseInt(hp, 10)) : null;
        for (const entryName of names) {
          if (roll || Number.isNaN(fixedValue)) {
            if (hpValue) await rollMonsterInitiative(tableId, entryName, bonusValue, null, hpValue);
            else await rollInitiative(tableId, entryName, bonusValue);
          } else {
            const value = Math.max(-50, Math.min(100, fixedValue));
            await addInitiativeEntry(tableId, entryName, value, bonusValue, null, hpValue);
          }
        }
      },
      () => {
        setName("");
        setFixed("");
        setHp("");
        setCount("1");
      },
    );
  }

  return (
    <details className="add-enemy">
      <summary>Agregar enemigo sin ficha (a mano)</summary>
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
        <label className="field">
          <span>PG (opcional)</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={hp}
            placeholder="—"
            onChange={(e) => setHp(e.target.value)}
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
        1, Goblin 2…). Con PG, los llevas aquí mismo; solo tú los ves. Para traer la ficha completa con sus ataques, usa
        "Agregar criaturas del bestiario".
      </p>
    </details>
  );
}
