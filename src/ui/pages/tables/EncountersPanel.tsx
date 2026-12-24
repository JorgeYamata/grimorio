import { useCallback, useEffect, useState } from "react";
import {
  deleteEncounter,
  listEncounters,
  markEncounterRun,
  saveEncounter,
  type EncounterDraft,
} from "../../../cloud/encountersApi";
import { addMonstersToInitiative } from "../../../cloud/initiativeApi";
import { monsterInitiative, SRD_MONSTERS } from "../../../content/srd/monsters";
import {
  addToEncounter,
  difficultyLabels,
  expandEncounter,
  rateEncounter,
  type Encounter,
  type EncounterMonster,
} from "../../../models/encounter";
import MonsterPicker from "./MonsterPicker";

interface EncountersPanelProps {
  tableId: string;
  edition: "2014" | "2024";
  partyLevels: number[];
}

const findMonster = (id: string) => SRD_MONSTERS.find((monster) => monster.id === id);
const xpOf = (id: string) => findMonster(id)?.xp ?? 0;

function summary(monsters: EncounterMonster[]): string {
  return monsters
    .map((entry) => `${findMonster(entry.monster_id)?.name ?? "Criatura"}${entry.count > 1 ? ` ×${entry.count}` : ""}`)
    .join(", ");
}

// Solo el DM: arma sus encuentros antes de jugar y los "corre" en la partida (entran todos a la iniciativa).
// Trae el bestiario, por eso se carga aparte (lazy).
export default function EncountersPanel({ tableId, edition, partyLevels }: EncountersPanelProps) {
  const [encounters, setEncounters] = useState<Encounter[] | null>(null);
  const [editing, setEditing] = useState<Encounter | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const reload = useCallback(() => {
    listEncounters(tableId)
      .then(setEncounters)
      .catch((loadError: unknown) => {
        setEncounters([]);
        setMessage(loadError instanceof Error ? loadError.message : "No se pudieron cargar los encuentros.");
      });
  }, [tableId]);

  useEffect(reload, [reload]);

  async function run(encounter: Encounter) {
    setBusy(true);
    setMessage("");
    try {
      let total = 0;
      for (const entry of encounter.monsters) {
        const monster = findMonster(entry.monster_id);
        if (!monster) continue;
        const names = await addMonstersToInitiative(
          tableId,
          { id: monster.id, name: monster.name, hp: monster.hp, initiativeBonus: monsterInitiative(monster) },
          entry.count,
          true, // cada grupo (los 4 goblins) comparte iniciativa
        );
        total += names.length;
      }
      await markEncounterRun(encounter.id);
      setMessage(`"${encounter.name}" está en marcha: entraron ${total} criaturas a la iniciativa (tiradas ocultas).`);
      reload();
    } catch (runError) {
      setMessage(runError instanceof Error ? runError.message : "No se pudo correr el encuentro.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(encounter: Encounter) {
    if (!window.confirm(`¿Borrar el encuentro "${encounter.name}"?`)) return;
    try {
      await deleteEncounter(encounter.id);
      reload();
    } catch (removeError) {
      setMessage(removeError instanceof Error ? removeError.message : "No se pudo borrar.");
    }
  }

  if (editing) {
    return (
      <EncounterEditor
        tableId={tableId}
        edition={edition}
        partyLevels={partyLevels}
        encounter={editing === "new" ? null : editing}
        onClose={(saved) => {
          setEditing(null);
          if (saved) reload();
        }}
      />
    );
  }

  return (
    <div className="encounters">
      {encounters === null ? (
        <p className="muted">Cargando…</p>
      ) : encounters.length === 0 ? (
        <p className="hint">
          Arma tus encuentros antes de la partida: eliges las criaturas, ves qué tan difícil será para tu grupo y,
          cuando llegue el momento, "Correr" las mete a todas a la iniciativa de un jalón.
        </p>
      ) : (
        <ul className="encounter-list">
          {encounters.map((encounter) => {
            const rating = rateEncounter(partyLevels, expandEncounter(encounter.monsters).map(xpOf), edition);
            return (
              <li key={encounter.id} className="encounter-item">
                <div className="encounter-item-head">
                  <strong>{encounter.name}</strong>
                  {rating && (
                    <span className={`difficulty-tag difficulty-${rating.difficulty}`}>
                      {difficultyLabels[edition][rating.difficulty]}
                    </span>
                  )}
                  {encounter.last_run_at && <span className="muted">· ya se corrió</span>}
                </div>
                <p className="muted">{summary(encounter.monsters) || "Sin criaturas todavía"}</p>
                {encounter.notes && <p className="encounter-notes">{encounter.notes}</p>}
                <div className="form-actions">
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={busy || encounter.monsters.length === 0}
                    onClick={() => void run(encounter)}
                  >
                    {encounter.last_run_at ? "Correr otra vez" : "Correr"}
                  </button>
                  <button type="button" className="button" onClick={() => setEditing(encounter)}>
                    Editar
                  </button>
                  <button type="button" className="button button-danger" onClick={() => void remove(encounter)}>
                    Borrar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" className="button" onClick={() => setEditing("new")}>
        + Nuevo encuentro
      </button>
      {message && <p className="hint">{message}</p>}
    </div>
  );
}

function EncounterEditor({
  tableId,
  edition,
  partyLevels,
  encounter,
  onClose,
}: {
  tableId: string;
  edition: "2014" | "2024";
  partyLevels: number[];
  encounter: Encounter | null;
  onClose: (saved: boolean) => void;
}) {
  const [draft, setDraft] = useState<EncounterDraft>({
    name: encounter?.name ?? "",
    notes: encounter?.notes ?? "",
    monsters: encounter?.monsters ?? [],
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const ids = expandEncounter(draft.monsters);

  function setCount(monsterId: string, count: number) {
    setDraft({
      ...draft,
      monsters:
        count <= 0
          ? draft.monsters.filter((entry) => entry.monster_id !== monsterId)
          : draft.monsters.map((entry) =>
              entry.monster_id === monsterId ? { ...entry, count: Math.min(20, count) } : entry,
            ),
    });
  }

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      await saveEncounter(tableId, draft, encounter?.id);
      onClose(true);
    } catch (saveError) {
      setMessage(saveError instanceof Error ? saveError.message : "No se pudo guardar.");
      setBusy(false);
    }
  }

  return (
    <div className="encounter-editor">
      <h3>{encounter ? "Editar encuentro" : "Nuevo encuentro"}</h3>
      <label className="field">
        <span>Nombre</span>
        <input
          value={draft.name}
          maxLength={60}
          placeholder="Emboscada en el camino"
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
      </label>
      <label className="field">
        <span>Notas (solo tú las ves)</span>
        <textarea
          value={draft.notes}
          maxLength={1000}
          rows={2}
          placeholder="Los goblins atacan desde los árboles; el jefe huye si pierde la mitad de sus PG."
          onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
        />
      </label>

      {draft.monsters.length > 0 && (
        <ul className="encounter-draft">
          {draft.monsters.map((entry) => (
            <li key={entry.monster_id}>
              <span>{findMonster(entry.monster_id)?.name ?? entry.monster_id}</span>
              <span className="muted">{xpOf(entry.monster_id).toLocaleString("es-MX")} XP c/u</span>
              <span className="stepper">
                <button
                  type="button"
                  className="button small"
                  aria-label="Quitar uno"
                  onClick={() => setCount(entry.monster_id, entry.count - 1)}
                >
                  −
                </button>
                <strong>{entry.count}</strong>
                <button
                  type="button"
                  className="button small"
                  aria-label="Agregar uno"
                  onClick={() => setCount(entry.monster_id, entry.count + 1)}
                >
                  +
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <MonsterPicker
        tableId={tableId}
        edition={edition}
        partyLevels={partyLevels}
        enemyMonsterIds={ids}
        onPick={(monster, count) =>
          setDraft((current) => ({ ...current, monsters: addToEncounter(current.monsters, monster.id, count) }))
        }
      />

      <div className="form-actions">
        <button type="button" className="button" disabled={busy} onClick={() => onClose(false)}>
          Cancelar
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={busy || draft.name.trim() === ""}
          onClick={() => void save()}
        >
          Guardar encuentro
        </button>
      </div>
      {draft.name.trim() === "" && <p className="hint">Ponle un nombre para poder guardarlo.</p>}
      {message && <p className="field-error">{message}</p>}
    </div>
  );
}
