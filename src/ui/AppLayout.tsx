import { useEffect } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { startCloudSync } from "../cloud/cloudSync";
import UpdatePrompt from "./pwa/UpdatePrompt";
import { useOnlineStatus } from "./pwa/connection";

export default function AppLayout() {
  const online = useOnlineStatus();

  // Arranca la sincronización con la nube (si está configurada y hay sesión iniciada).
  useEffect(() => startCloudSync(), []);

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

      <UpdatePrompt />
    </div>
  );
}