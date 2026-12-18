import { useEffect, useState } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import { rollMonsterInitiative } from "../../cloud/initiativeApi";
import { listMyTables } from "../../cloud/tablesApi";
import {
  CHALLENGE_RATINGS,
  emptyMonsterFilters,
  filterMonsters,
  formatModifier,
  MONSTER_TYPES,
  monsterInitiative,
  SRD_MONSTERS,
  type Monster,
  type MonsterFilters,
} from "../../content/srd/monsters";
import type { GameTable } from "../../models/gameTable";
import MonsterCard from "../components/MonsterCard";
import { useOnlineStatus } from "../pwa/connection";

const PAGE_SIZE = 60;

// Bestiario del SRD: buscar, filtrar, ver la ficha, tirar sus ataques y meterlo a la iniciativa.
export default function BestiaryPage() {
  const [filters, setFilters] = useState<MonsterFilters>(emptyMonsterFilters);
  const [openId, setOpenId] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const dmTables = useDmTables();

  const results = filterMonsters(SRD_MONSTERS, filters);
  const shown = results.slice(0, limit);
  const has2024 = SRD_MONSTERS.some((monster) => monster.edition === "2024");
  const update = (changes: Partial<MonsterFilters>) => {
    setFilters({ ...filters, ...changes });
    setLimit(PAGE_SIZE);
  };

  return (
    <section className="bestiary">
      <div className="page-title">
        <h1>Bestiario</h1>
      </div>

      <div className="panel filters">
        <label className="field filter-search">
          <span>Buscar</span>
          <input
            value={filters.text}
            placeholder="Nombre del monstruo"
            onChange={(event) => update({ text: event.target.value })}
          />
        </label>
        {has2024 && (
          <label className="field">
            <span>Edición</span>
            <select
              value={filters.edition}
              onChange={(event) => update({ edition: event.target.value as MonsterFilters["edition"] })}
            >
              <option value="all">Todas</option>
              <option value="2014">2014</option>
              <option value="2024">2024</option>
            </select>
          </label>
        )}
        <label className="field">
          <span>Tipo</span>
          <select value={filters.type} onChange={(event) => update({ type: event.target.value })}>
            <option value="">Todos</option>
            {MONSTER_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Desafío desde</span>
          <select value={filters.crMin} onChange={(event) => update({ crMin: event.target.value })}>
            <option value="">—</option>
            {CHALLENGE_RATINGS.map((cr) => (
              <option key={cr} value={cr}>
                {cr}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>hasta</span>
          <select value={filters.crMax} onChange={(event) => update({ crMax: event.target.value })}>
            <option value="">—</option>
            {CHALLENGE_RATINGS.map((cr) => (
              <option key={cr} value={cr}>
                {cr}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="muted">
        {results.length} monstruo{results.length === 1 ? "" : "s"}
        {!has2024 && " · Reglas 2014 (los de 2024 se agregan pronto)"}
      </p>

      <ul className="monster-list">
        {shown.map((monster) => {
          const open = monster.id === openId;
          return (
            <li key={monster.id} className={open ? "open" : ""}>
              <button
                type="button"
                className="monster-row"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : monster.id)}
              >
                <span className="monster-row-name">
                  <strong>{monster.name}</strong>
                  <span className="muted">
                    {monster.type} {monster.size.toLowerCase()}
                    {has2024 && ` · ${monster.edition}`}
                  </span>
                </span>
                <span className="monster-row-stats">
                  <span title="Desafío">VD {monster.cr}</span>
                  <span title="Clase de Armadura">CA {monster.ac}</span>
                  <span title="Puntos de golpe">PG {monster.hp}</span>
                </span>
              </button>
              {open && (
                <MonsterCard monster={monster}>
                  {dmTables.length > 0 && <AddToInitiative monster={monster} tables={dmTables} />}
                </MonsterCard>
              )}
            </li>
          );
        })}
      </ul>
      {results.length > shown.length && (
        <button type="button" className="button" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Ver más ({results.length - shown.length})
        </button>
      )}

      <p className="hint">
        Monstruos del SRD 5.1 (texto oficial en español) de Wizards of the Coast, con licencia CC-BY-4.0. Toca un número
        subrayado para tirarlo; las tiradas del bestiario solo las ves tú.
      </p>
    </section>
  );
}

// Mesas que diriges (para meter monstruos a su iniciativa). Vacío sin sesión o sin internet.
function useDmTables(): GameTable[] {
  const cloud = useCloudState();
  const online = useOnlineStatus();
  const [tables, setTables] = useState<GameTable[]>([]);
  const userId = cloud.userId;

  useEffect(() => {
    if (!userId || !online) return;
    let cancelled = false;
    listMyTables(userId)
      .then((result) => {
        if (!cancelled) setTables(result.asDm);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [userId, online]);

  return userId && online ? tables : [];
}

function AddToInitiative({ monster, tables }: { monster: Monster; tables: GameTable[] }) {
  const [tableId, setTableId] = useState(tables[0].id);
  const [count, setCount] = useState("1");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const bonus = monsterInitiative(monster);
  const table = tables.find((entry) => entry.id === tableId) ?? tables[0];

  async function handleAdd() {
    const amount = Math.max(1, Math.min(10, Number.parseInt(count, 10) || 1));
    setBusy(true);
    setMessage("");
    try {
      for (let index = 1; index <= amount; index++) {
        const name = amount === 1 ? monster.name : `${monster.name} ${index}`;
        await rollMonsterInitiative(table.id, name, bonus, monster.id, monster.hp);
      }
      setMessage(
        `${amount === 1 ? `${monster.name} entró` : `Entraron ${amount}`} a la iniciativa de ${table.name} (tirada oculta). En la mesa, toca "Ficha" para atacar y lleva sus PG.`,
      );
    } catch (addError) {
      const text = addError instanceof Error ? addError.message : "No se pudo agregar.";
      setMessage(/roll_initiative_monster/.test(text) ? `${text} (falta correr supabase/iniciativa-3.sql)` : text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="monster-initiative">
      {tables.length > 1 && (
        <label className="field">
          <span>Mesa</span>
          <select value={tableId} onChange={(event) => setTableId(event.target.value)}>
            {tables.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span>Cuántos</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={10}
          value={count}
          onChange={(event) => setCount(event.target.value)}
        />
      </label>
      <button type="button" className="button button-primary" disabled={busy} onClick={() => void handleAdd()}>
        Agregar a la iniciativa ({formatModifier(bonus)})
      </button>
      {message && <p className="hint">{message}</p>}
    </div>
  );
}
