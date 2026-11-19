import { Link, NavLink, Outlet } from "react-router";

export default function AppLayout() {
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
          <NavLink to="/catalogo">Catálogo</NavLink>
          <NavLink to="/ajustes">Ajustes</NavLink>
        </nav>
      </header>

      <main className="app-main">
        <Outlet />
      </main>

      <footer className="app-footer">
        Herramienta personal no oficial, compatible con 5E. Incluye material del SRD 5.1 y
        SRD 5.2.1 (CC-BY-4.0).
      </footer>
    </div>
  );
}