import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useCloudState } from "../../../cloud/cloudSync";
import { listMyTables } from "../../../cloud/tablesApi";
import { formatInviteCode, readTableName, tableEditionLabel, type GameTable } from "../../../models/gameTable";
import EmptyState from "../../components/EmptyState";
import CloudGate from "./CloudGate";
import { CreateTableForm } from "./TablesPage";

// Inicio del Modo DM: solo las mesas que diriges, sin tus personajes.
export default function DmHomePage() {
  return (
    <CloudGate>
      <DmHomeContent />
    </CloudGate>
  );
}

function DmHomeContent() {
  const cloud = useCloudState();
  const userId = cloud.userId!;
  const [tables, setTables] = useState<GameTable[] | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listMyTables(userId)
      .then((result) => {
        if (cancelled) return;
        setTables(result.asDm);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar tus mesas.");
      });
    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  return (
    <section>
      <div className="page-title">
        <h1>Tus mesas</h1>
        <button type="button" className="button" onClick={() => setReloadKey((key) => key + 1)}>
          Actualizar
        </button>
      </div>
      <p className="muted">Modo DM: aquí solo están las mesas que diriges. Tus personajes siguen en el modo Jugador.</p>

      {error && <p className="field-error">{error}</p>}

      {tables === null && !error ? (
        <p className="muted">Cargando tus mesas…</p>
      ) : (
        tables &&
        (tables.length === 0 ? (
          <EmptyState image="vacio-mesas.webp" title="Todavía no diriges ninguna mesa">
            <p>Crea tu primera mesa abajo y luego invita a tus jugadores por WhatsApp.</p>
          </EmptyState>
        ) : (
          <div className="panel">
            <div className="section-header">
              <h2>Mesas que diriges ({tables.length})</h2>
              <button type="button" className="button small" onClick={() => setShowCreate(!showCreate)}>
                {showCreate ? "Cerrar" : "+ Nueva mesa"}
              </button>
            </div>
            <ul className="card-grid">
              {tables.map((table) => (
                <li key={table.id}>
                  <Link to={`/mesa/${table.id}`} className="card table-card">
                    <span className={`edition-badge edition-${table.edition}`}>{tableEditionLabel(table.edition)}</span>
                    <h2>{table.name}</h2>
                    <p>
                      Código {formatInviteCode(table.invite_code)}
                      {table.call_link ? " · con llamada" : ""}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}

      {tables && (tables.length === 0 || showCreate) && (
        <div className="dm-create">
          <CreateTableForm defaultName={readTableName(cloud.email?.split("@")[0] ?? "")} />
        </div>
      )}
    </section>
  );
}
