import { useEffect, useState } from "react";
import EmptyState from "../../components/EmptyState";
import { Link, useNavigate } from "react-router";
import { useCloudState } from "../../../cloud/cloudSync";
import { createGameTable, joinGameTable, listMyTables, type MyTables } from "../../../cloud/tablesApi";
import {
  clearPendingInvite,
  isValidInviteCode,
  normalizeInviteCode,
  readPendingInvite,
  readTableName,
  saveTableName,
  tableEditionLabel,
  type GameTable,
  type TableEdition,
} from "../../../models/gameTable";
import CloudGate from "./CloudGate";

export default function TablesPage() {
  return (
    <CloudGate>
      <TablesContent />
    </CloudGate>
  );
}

function TablesContent() {
  const cloud = useCloudState();
  const userId = cloud.userId!;
  const [tables, setTables] = useState<MyTables | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0); // cambiarlo vuelve a cargar

  useEffect(() => {
    let cancelled = false; // si sales de la página antes de que responda, no se actualiza nada
    listMyTables(userId)
      .then((result) => {
        if (cancelled) return;
        setTables(result);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar tus mesas.");
      });
    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  const load = () => setReloadKey((key) => key + 1);

  const defaultName = readTableName(cloud.email?.split("@")[0] ?? "");

  return (
    <section>
      <div className="page-title">
        <h1>Mesas</h1>
        <button type="button" className="button" onClick={load}>
          Actualizar
        </button>
      </div>

      {error && <p className="field-error">{error}</p>}

      {tables === null && !error ? (
        <p className="muted">Cargando tus mesas…</p>
      ) : (
        tables &&
        (tables.asDm.length === 0 && tables.asPlayer.length === 0 ? (
          <EmptyState image="vacio-mesas.webp" title="Aún no tienes mesas">
            <p>Únete a la mesa de tu DM con su código de invitación, o crea una si tú diriges la partida.</p>
          </EmptyState>
        ) : (
          <>
            <TableList title="Mesas que diriges (DM)" tables={tables.asDm} empty="Todavía no diriges ninguna mesa." />
            <TableList title="Mesas donde juegas" tables={tables.asPlayer} empty="Todavía no te unes a ninguna mesa." />
          </>
        ))
      )}

      <div className="columns">
        <JoinTableForm defaultName={defaultName} />
        <CreateTableForm defaultName={defaultName} />
      </div>
    </section>
  );
}

export function TableList({ title, tables, empty }: { title: string; tables: GameTable[]; empty: string }) {
  return (
    <div className="panel">
      <h2>{title}</h2>
      {tables.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul className="card-grid">
          {tables.map((table) => (
            <li key={table.id}>
              <Link to={`/mesa/${table.id}`} className="card table-card">
                <span className={`edition-badge edition-${table.edition}`}>{tableEditionLabel(table.edition)}</span>
                <h2>{table.name}</h2>
                <p>DM: {table.dm_name}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function JoinTableForm({ defaultName }: { defaultName: string }) {
  const navigate = useNavigate();
  const [code, setCode] = useState(readPendingInvite); // si abrió una invitación antes de iniciar sesión
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleJoin() {
    const clean = normalizeInviteCode(code);
    if (!isValidInviteCode(clean)) return setError("El código tiene 6 letras o números, como ABC-123.");
    if (name.trim() === "") return setError("Escribe cómo te verán en la mesa.");
    setBusy(true);
    try {
      const tableId = await joinGameTable(clean, name);
      saveTableName(name);
      clearPendingInvite();
      navigate(`/mesa/${tableId}`);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "No se pudo unir.");
      setBusy(false);
    }
  }

  return (
    <form
      className="panel form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void handleJoin();
      }}
    >
      <h2>Unirme a una mesa</h2>
      <p className="hint">Pídele el código a tu DM.</p>
      <label className="field">
        <span>Código</span>
        <input
          value={code}
          placeholder="ABC-123"
          autoCapitalize="characters"
          autoComplete="off"
          className="invite-input"
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Tu nombre en la mesa</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </label>
      {error && <p className="field-error">{error}</p>}
      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Uniéndote…" : "Unirme"}
        </button>
      </div>
    </form>
  );
}

export function CreateTableForm({ defaultName }: { defaultName: string }) {
  const navigate = useNavigate();
  const [tableName, setTableName] = useState("");
  const [edition, setEdition] = useState<TableEdition>("mixed");
  const [dmName, setDmName] = useState(defaultName);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleCreate() {
    if (tableName.trim() === "") return setError("Ponle nombre a la mesa.");
    if (dmName.trim() === "") return setError("Escribe cómo te verán tus jugadores.");
    setBusy(true);
    try {
      const table = await createGameTable(tableName, edition, dmName);
      navigate(`/mesa/${table.id}`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "No se pudo crear la mesa.");
      setBusy(false);
    }
  }

  return (
    <form
      className="panel form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void handleCreate();
      }}
    >
      <h2>Crear una mesa (soy DM)</h2>
      <label className="field">
        <span>Nombre de la mesa</span>
        <input
          value={tableName}
          maxLength={60}
          placeholder="Ej. La maldición de Strahd"
          onChange={(e) => setTableName(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Reglas</span>
        <select value={edition} onChange={(e) => setEdition(e.target.value as TableEdition)}>
          <option value="mixed">Ambas: personajes 2014 y 2024</option>
          <option value="2024">Solo 2024</option>
          <option value="2014">Solo 2014</option>
        </select>
      </label>
      <label className="field">
        <span>Tu nombre como DM</span>
        <input value={dmName} maxLength={40} onChange={(e) => setDmName(e.target.value)} />
      </label>
      {error && <p className="field-error">{error}</p>}
      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Creando…" : "Crear mesa"}
        </button>
      </div>
    </form>
  );
}
