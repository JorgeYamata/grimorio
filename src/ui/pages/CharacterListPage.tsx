import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "react-router";
import { listCharacters } from "../../db/characterRepository";
import { characterSubtitle } from "../labels";

export default function CharacterListPage() {
  // useLiveQuery vuelve a leer automáticamente cuando cambia la base de datos.
  const characters = useLiveQuery(listCharacters, []);

  return (
    <section>
      <div className="page-title">
        <h1>Mis personajes</h1>
        <Link to="/personaje/nuevo" className="button">
          + Nuevo personaje
        </Link>
      </div>

      {characters === undefined ? (
        <p className="muted">Cargando personajes…</p>
      ) : characters.length === 0 ? (
        <div className="panel placeholder">
          <h2>Tu grimorio está vacío</h2>
          <p>Crea tu primer personaje para empezar.</p>
          <p className="muted">
            ¿Tienes una copia de otro dispositivo? Impórtala en <Link to="/ajustes">Ajustes</Link>.
          </p>
        </div>
      ) : (
        <ul className="card-grid">
          {characters.map((character) => (
            <li key={character.id}>
              <Link to={`/personaje/${character.id}`} className="card character-card">
                <span className={`edition-badge edition-${character.edition}`}>{character.edition}</span>
                <h2>{character.name}</h2>
                <p>{characterSubtitle(character)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}