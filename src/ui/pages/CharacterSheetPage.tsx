import { Link, NavLink, Outlet, useParams } from "react-router";
import { findMockCharacter } from "../../data/mockCharacters";

const tabs = [
  { to: "resumen", label: "Resumen" },
  { to: "atributos", label: "Atributos" },
  { to: "inventario", label: "Inventario" },
  { to: "hechizos", label: "Hechizos" },
  { to: "progreso", label: "Progreso" },
  { to: "notas", label: "Notas" },
];

export default function CharacterSheetPage() {
  const { id } = useParams();
  const character = id ? findMockCharacter(id) : undefined;

  if (!character) {
    return (
      <section className="panel placeholder">
        <h2>Personaje no encontrado</h2>
        <Link to="/" className="button">
          Volver a la lista
        </Link>
      </section>
    );
  }

  return (
    <section className="sheet">
      <header className="sheet-header">
        <div>
          <h1>{character.name}</h1>
          <p>
            {character.species} · {character.className} · Nivel {character.level}
          </p>
        </div>
        <span className={`edition-badge edition-${character.edition}`}>
          Reglas {character.edition}
        </span>
      </header>

      <nav className="sheet-tabs">
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to}>
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <div className="sheet-content">
        <Outlet context={character} />
      </div>
    </section>
  );
}