import { useEffect } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { dismissReceived, startCloudSync, useCloudState } from "../cloud/cloudSync";
import { listMyTables } from "../cloud/tablesApi";
import DiceTray from "./dice/DiceTray";
import { setRollContext } from "./dice/diceStore";
import { startRollFeed } from "./dice/rollFeed";
import UpdatePrompt from "./pwa/UpdatePrompt";
import { useOnlineStatus } from "./pwa/connection";

export default function AppLayout() {
  const online = useOnlineStatus();
  const { received, userId } = useCloudState();

  // Arranca la sincronización con la nube (si está configurada y hay sesión iniciada).
  useEffect(() => startCloudSync(), []);

  // Con sesión iniciada, escucha en vivo las tiradas de mis mesas.
  useEffect(() => {
    setRollContext(userId);
    if (!userId) return;
    listMyTables(userId)
      .then(({ asDm, asPlayer }) =>
        setRollContext(userId, new Map([...asDm, ...asPlayer].map((table) => [table.id, table.name]))),
      )
      .catch(() => undefined);
    return startRollFeed(userId);
  }, [userId]);

  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="brand">
          Grimorio
        </Link>
        <nav className="main-nav">
          <NavLink to="/" end>
            Personajes
          </NavLink>
          <NavLink to="/mesas">Mesas</NavLink>
          <NavLink to="/catalogo">Catálogo</NavLink>
          <NavLink to="/ajustes">Ajustes</NavLink>
        </nav>
      </header>

      {!online && (
        <p className="offline-banner" role="status">
          Sin conexión. Todo sigue funcionando; tus cambios se guardan en este dispositivo.
        </p>
      )}

      <main className="app-main">
        <Outlet />
      </main>

      <footer className="app-footer">
        Herramienta personal no oficial, compatible con 5E. Incluye material del SRD 5.1 y
        SRD 5.2.1 (CC-BY-4.0).
      </footer>

      {received.length > 0 && (
        <div className="pwa-toast award-toast" role="status">
          <p>
            <strong>Tu DM te dio:</strong>
          </p>
          <ul>
            {received.map((award, index) => (
              <li key={index}>
                {award.characterName}: {award.text}
              </li>
            ))}
          </ul>
          <div className="pwa-toast-actions">
            <button type="button" className="button button-primary" onClick={dismissReceived}>
              ¡Genial!
            </button>
          </div>
        </div>
      )}

      <DiceTray />

      <UpdatePrompt />
    </div>
  );
}